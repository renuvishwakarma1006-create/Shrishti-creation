// Supabase Edge Function: chat — the website's AI shopping assistant.
//
// Secrets (Supabase dashboard → Edge Functions → Secrets, never in code or chat):
//   ANTHROPIC_API_KEY   the studio's Claude API key (the assistant stays offline without it)
//   ALLOWED_ORIGINS     optional extra site origins, comma-separated (custom domain)
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are injected by Supabase and never reach the browser.
// verify_jwt is off (see supabase/config.toml): the website may use a publishable key that is not a JWT; every
// request is checked here instead (origin allow-list, private chat token, size and rate limits).
import Anthropic from 'npm:@anthropic-ai/sdk@1';
import { createClient } from 'npm:@supabase/supabase-js@2';
import { CHAT_ORDER_NOTE, createHandler, parseAllowedOrigins, type Llm, type ServiceRow, type SessionRow, type Settings, type Store } from './core.ts';

const url = Deno.env.get('SUPABASE_URL');
const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
if (!url || !serviceKey) throw new Error('chat: SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY are not set');
const db = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });

const SERVICE_COLS = 'id, category_id, title, description, image, price_from, price_is_fixed, price_note, delivery_note, status';
const SESSION_COLS = 'id, status, lang, customer_name, customer_phone, enquiry_id, order_id, message_count';
const MESSAGE_COLS = 'id, role, content, data, created_at';
const must = <T>(r: { data: T; error: { message: string } | null }, what: string): T => { if (r.error) throw new Error(`${what}: ${r.error.message}`); return r.data; };

const store: Store = {
  async getSettings() {
    return must(await db.from('chatbot_settings').select('enabled, model, business_instructions, max_messages_per_session, daily_token_limit').eq('id', 'default').maybeSingle(), 'settings') as Settings | null;
  },
  async knowledge() {
    return (must(await db.from('chatbot_knowledge').select('title, body').eq('status', 'active').order('sort_order').limit(40), 'knowledge') ?? []) as { title: string; body: string }[];
  },
  async categories() {
    return (must(await db.from('service_categories').select('id, name').eq('status', 'active').order('sort_order'), 'categories') ?? []) as { id: string; name: string }[];
  },
  async findSession(tokenHash) {
    return must(await db.from('chatbot_sessions').select(SESSION_COLS).eq('token_hash', tokenHash).maybeSingle(), 'session') as SessionRow | null;
  },
  async createSession(tokenHash, ipHash, lang) {
    return must(await db.from('chatbot_sessions').insert({ token_hash: tokenHash, ip_hash: ipHash, lang }).select(SESSION_COLS).single(), 'create session') as SessionRow;
  },
  async countSessionsByIp(ipHash, since) {
    const r = await db.from('chatbot_sessions').select('id', { count: 'exact', head: true }).eq('ip_hash', ipHash).gte('created_at', since);
    if (r.error) throw new Error(r.error.message);
    return r.count ?? 0;
  },
  async updateSession(id, patch) { must(await db.from('chatbot_sessions').update(patch).eq('id', id), 'update session'); },
  async addMessage(sessionId, role, content, data) {
    return must(await db.from('chatbot_messages').insert({ session_id: sessionId, role, content, data }).select(MESSAGE_COLS).single(), 'add message') as never;
  },
  async messages(sessionId, limit, after) {
    let q = db.from('chatbot_messages').select(MESSAGE_COLS).eq('session_id', sessionId).order('created_at', { ascending: false }).limit(limit);
    if (after) q = q.gt('created_at', after);
    return ((must(await q, 'messages') ?? []) as never[]).reverse();
  },
  async countUserMessagesSince(sessionId, since) {
    const r = await db.from('chatbot_messages').select('id', { count: 'exact', head: true }).eq('session_id', sessionId).eq('role', 'user').gte('created_at', since);
    if (r.error) throw new Error(r.error.message);
    return r.count ?? 0;
  },
  async searchServices(words, categoryId, maxPrice) {
    let q = db.from('services').select(SERVICE_COLS).eq('status', 'active').order('sort_order').limit(40);
    // searchWords() allows only letters and digits, so the words are safe inside this filter string.
    if (words.length) q = q.or(words.flatMap((w) => [`title.ilike.%${w}%`, `description.ilike.%${w}%`]).join(','));
    if (categoryId) q = q.eq('category_id', categoryId);
    if (maxPrice !== null) q = q.gt('price_from', 0).lte('price_from', maxPrice);
    return (must(await q, 'search') ?? []) as ServiceRow[];
  },
  async getServices(ids) {
    if (!ids.length) return [];
    return (must(await db.from('services').select(SERVICE_COLS).in('id', ids), 'services') ?? []) as ServiceRow[];
  },
  async cart(sessionId) {
    return (must(await db.from('chatbot_cart_items').select('service_id, quantity').eq('session_id', sessionId).order('added_at'), 'cart') ?? []) as { service_id: string; quantity: number }[];
  },
  async setCartItem(sessionId, serviceId, quantity) { must(await db.from('chatbot_cart_items').upsert({ session_id: sessionId, service_id: serviceId, quantity }, { onConflict: 'session_id,service_id' }), 'cart set'); },
  async removeCartItem(sessionId, serviceId) { must(await db.from('chatbot_cart_items').delete().eq('session_id', sessionId).eq('service_id', serviceId), 'cart remove'); },
  async clearCart(sessionId) { must(await db.from('chatbot_cart_items').delete().eq('session_id', sessionId), 'cart clear'); },
  async countChatOrdersSince(phone, since) {
    const r = await db.from('orders').select('id', { count: 'exact', head: true }).eq('customer_phone', phone).eq('notes', CHAT_ORDER_NOTE).gte('created_at', since);
    if (r.error) throw new Error(r.error.message);
    return r.count ?? 0;
  },
  // Same rows as the cart page's checkout in the payments function: an unpaid order awaiting confirmation,
  // its items at database prices, and an approved quotation holding only the hash of the payment-link secret.
  async createOrder({ name, phone, summary, totalRupees, lines, secretHash }) {
    const order = must(await db.from('orders').insert({ customer_name: name, customer_phone: phone, service_title: summary, quantity: String(lines.reduce((n, l) => n + l.quantity, 0)), amount: totalRupees, status: 'awaiting_confirmation', notes: CHAT_ORDER_NOTE }).select('id').single(), 'order') as { id: string };
    must(await db.from('order_items').insert(lines.map((l) => ({ order_id: order.id, service_id: l.service_id, title: l.title, quantity: String(l.quantity), unit_amount: l.unit_amount }))), 'order items');
    must(await db.from('quotations').insert({ order_id: order.id, customer_name: name, service_title: summary, base_amount: totalRupees, status: 'approved', accepted_at: new Date().toISOString(), access_token_hash: secretHash, quantity_note: `${lines.length} item(s)` }), 'quotation');
    return order.id;
  },
  async countEnquiriesSince(phone, since) {
    const r = await db.from('enquiries').select('id', { count: 'exact', head: true }).eq('customer_phone', phone).gte('created_at', since);
    if (r.error) throw new Error(r.error.message);
    return r.count ?? 0;
  },
  async insertEnquiry(row) { return (must(await db.from('enquiries').insert(row).select('id').single(), 'enquiry') as { id: string }).id; },
  async appendEnquiryNotes(id, text) {
    const cur = must(await db.from('enquiries').select('notes').eq('id', id).maybeSingle(), 'enquiry read') as { notes: string } | null;
    if (cur) must(await db.from('enquiries').update({ notes: `${cur.notes}${text}`.slice(0, 6000) }).eq('id', id), 'enquiry update');
  },
  async usageOn(day) {
    const r = must(await db.from('chatbot_usage').select('input_tokens, output_tokens').eq('day', day).maybeSingle(), 'usage') as { input_tokens: number; output_tokens: number } | null;
    return { input_tokens: Number(r?.input_tokens ?? 0), output_tokens: Number(r?.output_tokens ?? 0) };
  },
  async addUsage(day, inputTokens, outputTokens) {
    const cur = must(await db.from('chatbot_usage').select('requests, input_tokens, output_tokens').eq('day', day).maybeSingle(), 'usage') as { requests: number; input_tokens: number; output_tokens: number } | null;
    must(await db.from('chatbot_usage').upsert({ day, requests: (cur?.requests ?? 0) + 1, input_tokens: Number(cur?.input_tokens ?? 0) + inputTokens, output_tokens: Number(cur?.output_tokens ?? 0) + outputTokens }, { onConflict: 'day' }), 'usage add');
  },
  async logEvent(sessionId, type, detail) { await db.from('chatbot_events').insert({ session_id: sessionId, type, detail }); },
};

const apiKey = Deno.env.get('ANTHROPIC_API_KEY');
const client = apiKey ? new Anthropic({ apiKey, maxRetries: 2, timeout: 45_000 }) : null;
const llm: Llm | null = client ? { create: (params) => client.messages.create(params as never) as never } : null;

const handle = createHandler({ store, llm, allowedOrigins: parseAllowedOrigins(Deno.env.get('ALLOWED_ORIGINS')) });

Deno.serve((req) => handle(req, (req.headers.get('x-forwarded-for') ?? '').split(',')[0].trim()));
