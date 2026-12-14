import { supabase } from '@/lib/supabase';
import type { CanvaDesignSpec } from '@/data/services';

/**
 * Browser side of the Canva integration. Every call goes to the `canva` Edge Function with the signed-in
 * user's session; tokens and secrets never reach the browser. No simulated responses: when the function
 * is not deployed or not configured the caller receives an error / `configured:false`.
 */
export type CanvaStatus = { configured: boolean; connected: boolean; displayName?: string; scopes?: string[]; expiresAt?: string | null };
export type CanvaDesignInfo = { canvaDesignId: string; title: string; serviceId: string; editUrl: string; viewUrl: string; thumbnailUrl: string; exportUrl: string; notes: string; saved?: boolean };

export class CanvaCallError extends Error {
  code: string;
  constructor(message: string, code: string) { super(message); this.code = code; }
}

async function call<T>(action: string, extra: Record<string, unknown> = {}): Promise<T> {
  if (!supabase) throw new CanvaCallError('Canva needs the live studio backend, which is not available here.', 'no-backend');
  const { data, error } = await supabase.functions.invoke('canva', { body: { action, ...extra } });
  if (!error) return data as T;
  const response = (error as { context?: unknown }).context;
  if (response instanceof Response) {
    try {
      const detail = (await response.json()) as { error?: string; code?: string };
      throw new CanvaCallError(detail.error ?? 'Canva request failed.', detail.code ?? 'error');
    } catch (inner) {
      if (inner instanceof CanvaCallError) throw inner;
    }
    if (response.status === 404) throw new CanvaCallError('The Canva service is not deployed yet.', 'not-deployed');
  }
  throw new CanvaCallError('We could not reach the Canva service. Please try again.', 'unreachable');
}

export const canvaApi = {
  status: () => call<CanvaStatus>('status'),
  start: () => call<{ authorizeUrl: string }>('start'),
  callback: (code: string, state: string) => call<{ connected: boolean; displayName: string }>('callback', { code, state }),
  disconnect: () => call<{ connected: boolean }>('disconnect'),
  listDesigns: (query = '') => call<{ designs: CanvaDesignInfo[] }>('list-designs', { query }),
  createDesign: (input: { title: string; serviceId: string; spec: CanvaDesignSpec }) => call<{ design: CanvaDesignInfo }>('create-design', input),
  getDesign: (canvaDesignId: string) => call<{ design: CanvaDesignInfo }>('get-design', { canvaDesignId }),
  saveDesign: (input: { canvaDesignId: string; serviceId?: string; notes?: string }) => call<{ design: CanvaDesignInfo }>('save-design', input),
  exportStart: (canvaDesignId: string, format: 'pdf' | 'png' | 'jpg') => call<{ jobId: string; status: string }>('export-start', { canvaDesignId, format }),
  exportStatus: (jobId: string, canvaDesignId?: string) => call<{ status: string; urls: string[] }>('export-status', { jobId, canvaDesignId }),
  adminStatus: () => call<{ configured: boolean; redirectUri: string | null; scopes: string[]; connections: number; designs: number }>('admin-status'),
};

export const REQUIRED_SECRETS = ['CANVA_CLIENT_ID', 'CANVA_CLIENT_SECRET', 'CANVA_REDIRECT_URI', 'CANVA_TOKEN_KEY'];
export const CALLBACK_PATH = '/canva/callback';

/** One-click design: remembers what the customer wanted, connects Canva if needed, then opens a new sized design straight away. */
const INTENT_KEY = 'shrishti-canva-intent';
type Intent = { serviceId: string; title: string; spec: CanvaDesignSpec };
export const canvaIntent = {
  set(intent: Intent) { try { localStorage.setItem(INTENT_KEY, JSON.stringify(intent)); } catch { /* storage unavailable */ } },
  take(): Intent | null {
    try {
      const raw = localStorage.getItem(INTENT_KEY);
      localStorage.removeItem(INTENT_KEY);
      return raw ? (JSON.parse(raw) as Intent) : null;
    } catch { return null; }
  },
};

/** Opens Canva in this tab: straight to the editor when connected, otherwise via the one-time Canva approval screen. */
export async function quickDesign(intent: Intent): Promise<void> {
  const status = await canvaApi.status();
  if (!status.configured) throw new CanvaCallError('Canva is not switched on yet. You can still send us a design link in a quote request.', 'not-configured');
  if (!status.connected) {
    canvaIntent.set(intent);
    const { authorizeUrl } = await canvaApi.start();
    window.location.assign(authorizeUrl);
    return;
  }
  const { design } = await canvaApi.createDesign({ title: intent.title, serviceId: intent.serviceId, spec: intent.spec });
  lastDesign.set(design);
  window.location.assign(design.editUrl);
}

/** The design the customer is working on, so the page they return to from Canva can offer to send it to the studio on WhatsApp. */
const LAST_KEY = 'shrishti-canva-last';
export type LastDesign = { title: string; serviceId: string; viewUrl: string; designId?: string };
export const lastDesign = {
  set(design: { title?: string; serviceId?: string; viewUrl?: string; canvaDesignId?: string }) {
    try { localStorage.setItem(LAST_KEY, JSON.stringify({ title: design.title ?? '', serviceId: design.serviceId ?? '', viewUrl: design.viewUrl ?? '', designId: design.canvaDesignId ?? '' })); } catch { /* storage unavailable */ }
  },
  get(): LastDesign | null {
    try { const raw = localStorage.getItem(LAST_KEY); return raw ? (JSON.parse(raw) as LastDesign) : null; } catch { return null; }
  },
};
