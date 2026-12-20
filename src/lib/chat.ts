import { supabase } from '@/lib/supabase';

/**
 * Browser side of the chat assistant. It talks only to the `chat` Edge Function; the AI key, prices and the
 * database stay on the server. The private chat token is kept in this browser so the conversation survives a reload.
 */
export type ChatCard = { id: string; title: string; image: string; price: string; buyOnline: boolean; category: string };
export type ChatMessage = { id: string; role: 'user' | 'assistant' | 'owner'; content: string; createdAt: string; cards: ChatCard[]; payLink: string | null; handoff: boolean; enquiry: boolean };
export type ChatCartLine = { serviceId: string; title: string; quantity: number; unitPrice: number | null; lineTotal: number | null; buyOnline: boolean };
export type ChatCart = { lines: ChatCartLine[]; itemCount: number; onlineTotal: number; allBuyOnline: boolean };
export type ChatReply = { token?: string; offline?: boolean; message?: string; notice?: string; messages?: ChatMessage[]; status?: 'ai' | 'human' | 'closed'; cart?: ChatCart; customer?: { name: string; hasPhone: boolean } };

const KEY = 'shrishti-chat-token';
export const chatAvailable = (): boolean => supabase !== null;
export function readChatToken(): string | null { try { const t = localStorage.getItem(KEY); return t && /^[a-f0-9]{64}$/.test(t) ? t : null; } catch { return null; } }
function saveToken(t: string | undefined) { if (t) { try { localStorage.setItem(KEY, t); } catch { /* private mode */ } } }
export function forgetChat() { try { localStorage.removeItem(KEY); } catch { /* ignore */ } }

export class ChatError extends Error { constructor(message: string, readonly code: string) { super(message); } }

async function call(body: Record<string, unknown>): Promise<ChatReply> {
  if (!supabase) throw new ChatError('The chat needs the live studio backend.', 'no-backend');
  const { data, error } = await supabase.functions.invoke('chat', { body });
  if (!error && data) { const r = data as ChatReply; saveToken(r.token); return r; }
  const res = (error as { context?: unknown } | null)?.context;
  if (res instanceof Response) {
    let parsed: { error?: string; code?: string } = {};
    try { parsed = (await res.json()) as typeof parsed; } catch { /* not json */ }
    if (parsed.code === 'no-session') forgetChat();
    throw new ChatError(parsed.error || 'Something went wrong. Please try again.', parsed.code || 'error');
  }
  throw new ChatError('Could not reach the studio. Please check your connection and try again.', 'network');
}

const STATUS_KEY = 'shrishti-chat-enabled';
/** Whether the studio has switched the assistant on. Remembered for 5 minutes in this tab so pages do not ask every time. */
export async function chatEnabled(): Promise<boolean> {
  if (!supabase) return false;
  try { const c = JSON.parse(sessionStorage.getItem(STATUS_KEY) ?? 'null') as { v: boolean; t: number } | null; if (c && Date.now() - c.t < 300_000) return c.v; } catch { /* ignore */ }
  try {
    const { data, error } = await supabase.functions.invoke('chat', { body: { action: 'status' } });
    const v = !error && (data as { enabled?: boolean } | null)?.enabled === true;
    try { sessionStorage.setItem(STATUS_KEY, JSON.stringify({ v, t: Date.now() })); } catch { /* ignore */ }
    return v;
  } catch { return false; }
}

export const sendChat = (message: string, lang: string) => call({ action: 'send', message, lang, token: readChatToken() ?? undefined });
export const chatHistory = (after?: string) => call({ action: 'history', token: readChatToken(), after });
export const chatCart = (op: 'add' | 'set' | 'remove', serviceId: string, quantity = 1) => call({ action: 'cart', token: readChatToken(), op, serviceId, quantity });
export const chatCheckout = (name: string, phone: string, website: string, lang: string) => call({ action: 'checkout', token: readChatToken(), name, phone, website, lang });
export const chatEnquiry = (name: string, phone: string, details: string, website: string, lang: string) => call({ action: 'enquiry', token: readChatToken(), name, phone, details, website, lang });
