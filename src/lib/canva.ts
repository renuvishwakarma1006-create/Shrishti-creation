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
