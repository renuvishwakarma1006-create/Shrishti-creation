/**
 * Canva Connect integration, separated from Deno/Supabase so it can be tested with fakes.
 * Secrets (client id/secret, token key) and the service-role database client live only in index.ts.
 *
 * POST { action, ... }  with a Supabase user JWT. Actions:
 *   status | start | callback | disconnect | list-designs | create-design | get-design | save-design | export-start | export-status | admin-status
 *
 * Rules:
 *  - Authorization-code flow with PKCE (S256) and a single-use `state` bound to the signed-in user.
 *  - Access and refresh tokens are encrypted (AES-GCM) before storage and never returned to the browser.
 *  - Browser calls are accepted only from allow-listed origins.
 *  - If the integration is not configured, nothing is simulated: status says configured:false.
 * Canva endpoint shapes below follow the public Connect API docs; items marked VERIFY must be confirmed against a real integration.
 */
export const CANVA_AUTHORIZE_URL = 'https://www.canva.com/api/oauth/authorize';
export const CANVA_API = 'https://api.canva.com/rest/v1';
export const SCOPES = ['profile:read', 'design:meta:read', 'design:content:read', 'design:content:write'];
export const STATE_TTL_MS = 10 * 60 * 1000;
export const REFRESH_MARGIN_MS = 60 * 1000;

export interface Config { clientId: string; clientSecret: string; redirectUri: string; tokenKey: string }
export interface Connection { user_id: string; canva_user_id: string; display_name: string; scopes: string[]; access_token_enc: string; refresh_token_enc: string; expires_at: string }
export interface DesignRow { id?: string; user_id: string; canva_design_id: string; title: string; service_id: string; edit_url: string; view_url: string; thumbnail_url: string; export_url: string; notes: string }

export interface Store {
  saveState(row: { state_hash: string; user_id: string; code_verifier_enc: string; expires_at: string }): Promise<void>;
  /** Returns and deletes the state (single use). */
  takeState(hash: string): Promise<{ user_id: string; code_verifier_enc: string; expires_at: string } | null>;
  getConnection(userId: string): Promise<Connection | null>;
  upsertConnection(row: Connection): Promise<void>;
  deleteConnection(userId: string): Promise<void>;
  upsertDesign(row: DesignRow): Promise<void>;
  listDesigns(userId: string): Promise<DesignRow[]>;
  getDesign(userId: string, canvaDesignId: string): Promise<DesignRow | null>;
  isAdmin(userId: string): Promise<boolean>;
  counts(): Promise<{ connections: number; designs: number }>;
}

export interface Deps {
  config: Config | null;
  store: Store;
  fetch: typeof fetch;
  now: () => number;
  /** Validates the bearer token with Supabase Auth; returns the user id or null. */
  userId: (authorization: string | null) => Promise<string | null>;
  allowedOrigins: string[];
}

/* ------------------------------------------------------------------ crypto */
const enc = new TextEncoder();
const dec = new TextDecoder();
const b64 = (bytes: Uint8Array): string => btoa(String.fromCharCode(...bytes));
const unb64 = (text: string): Uint8Array<ArrayBuffer> => Uint8Array.from(atob(text), (c) => c.charCodeAt(0));
export const b64url = (bytes: Uint8Array): string => b64(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

export function randomToken(bytes = 32): string { return b64url(crypto.getRandomValues(new Uint8Array(bytes))); }
export async function sha256Hex(text: string): Promise<string> {
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(text)));
  return Array.from(hash, (b) => b.toString(16).padStart(2, '0')).join('');
}
export async function pkceChallenge(verifier: string): Promise<string> {
  return b64url(new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(verifier))));
}
/** Reads CANVA_TOKEN_KEY leniently: ignores spaces, quotes and line breaks; accepts standard or URL-safe base64, or 64 hex characters. */
export function parseTokenKey(value: string): Uint8Array<ArrayBuffer> {
  const clean = value.replace(/[\s"']/g, '');
  if (/^[0-9a-fA-F]{64}$/.test(clean)) return Uint8Array.from(clean.match(/../g) ?? [], (h) => parseInt(h, 16));
  let std = clean.replace(/-/g, '+').replace(/_/g, '/');
  while (std.length % 4) std += '=';
  try { return unb64(std); } catch { throw new Error('CANVA_TOKEN_KEY is not valid base64'); }
}
/** A proper 32-byte key (base64 or hex) is used as is. Any other secret of at least 32 characters is stretched to 32 bytes with SHA-256. */
async function keyBytes(value: string): Promise<Uint8Array<ArrayBuffer>> {
  try { const raw = parseTokenKey(value); if (raw.length === 32) return raw; } catch { /* fall through */ }
  const text = value.replace(/[\s"']/g, '');
  if (text.length >= 32) return new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(text)));
  throw new Error(`CANVA_TOKEN_KEY is only ${text.length} characters long after cleanup; it must be at least 32 (best: 32 random bytes, base64 encoded)`);
}
async function aesKey(keyB64: string): Promise<CryptoKey> {
  return crypto.subtle.importKey('raw', await keyBytes(keyB64), 'AES-GCM', false, ['encrypt', 'decrypt']);
}
export async function encrypt(plain: string, keyB64: string): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const cipher = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await aesKey(keyB64), enc.encode(plain)));
  const out = new Uint8Array(iv.length + cipher.length); out.set(iv); out.set(cipher, iv.length);
  return b64(out);
}
export async function decrypt(payload: string, keyB64: string): Promise<string> {
  const all = unb64(payload);
  return dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: all.slice(0, 12) }, await aesKey(keyB64), all.slice(12)));
}

export function configFromEnv(get: (k: string) => string | undefined): Config | null {
  const clientId = get('CANVA_CLIENT_ID'), clientSecret = get('CANVA_CLIENT_SECRET'), redirectUri = get('CANVA_REDIRECT_URI'), tokenKey = get('CANVA_TOKEN_KEY');
  return clientId && clientSecret && redirectUri && tokenKey ? { clientId, clientSecret, redirectUri, tokenKey } : null;
}

export const DEFAULT_ALLOWED_ORIGINS = ['https://shrishti-creation.vercel.app', 'http://localhost:5173', 'http://127.0.0.1:5173', 'http://localhost:4173', 'http://127.0.0.1:4173'];
export function parseAllowedOrigins(extra: string | undefined | null): string[] {
  const added = (extra ?? '').split(',').map((v) => v.trim().replace(/\/+$/, '')).filter((v) => /^https?:\/\/[^\s/*]+$/i.test(v));
  return [...new Set([...DEFAULT_ALLOWED_ORIGINS, ...added])];
}

/* ------------------------------------------------------------------ Canva errors */
export class CanvaError extends Error {
  code: string;
  status: number;
  constructor(code: 'reconnect-required' | 'not-permitted' | 'rate-limited' | 'not-found' | 'canva-unavailable' | 'bad-request', message: string, status: number) { super(message); this.code = code; this.status = status; }
}
function mapStatus(status: number): CanvaError {
  if (status === 401) return new CanvaError('reconnect-required', 'Canva rejected the connection. Please reconnect your Canva account.', 401);
  if (status === 403) return new CanvaError('not-permitted', 'Your Canva account or plan does not allow this action.', 403);
  if (status === 404) return new CanvaError('not-found', 'Canva could not find that item.', 404);
  if (status === 429) return new CanvaError('rate-limited', 'Canva is busy. Please try again in a minute.', 429);
  if (status >= 400 && status < 500) return new CanvaError('bad-request', 'Canva did not accept that request.', 400);
  return new CanvaError('canva-unavailable', 'Canva is not responding right now. Please try again shortly.', 502);
}

const basic = (c: Config) => `Basic ${btoa(`${c.clientId}:${c.clientSecret}`)}`;
type TokenResponse = { access_token: string; refresh_token: string; expires_in: number; scope?: string };

async function tokenRequest(deps: Deps, c: Config, params: Record<string, string>): Promise<TokenResponse> {
  let res: Response;
  try {
    res = await deps.fetch(`${CANVA_API}/oauth/token`, { method: 'POST', headers: { Authorization: basic(c), 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(params).toString() });
  } catch { throw new CanvaError('canva-unavailable', 'Canva is not responding right now. Please try again shortly.', 502); }
  if (!res.ok) throw res.status === 400 || res.status === 401 ? new CanvaError('reconnect-required', 'Canva did not accept the sign-in. Please connect again.', 401) : mapStatus(res.status);
  return (await res.json()) as TokenResponse;
}

/** Returns a valid access token, refreshing (and re-storing the rotated refresh token) when it is about to expire. */
export async function accessTokenFor(deps: Deps, userId: string): Promise<string> {
  const c = deps.config!;
  const conn = await deps.store.getConnection(userId);
  if (!conn) throw new CanvaError('reconnect-required', 'Canva is not connected.', 401);
  if (Date.parse(conn.expires_at) - deps.now() > REFRESH_MARGIN_MS) return decrypt(conn.access_token_enc, c.tokenKey);
  const refresh = await decrypt(conn.refresh_token_enc, c.tokenKey);
  const t = await tokenRequest(deps, c, { grant_type: 'refresh_token', refresh_token: refresh });
  await deps.store.upsertConnection({ ...conn, access_token_enc: await encrypt(t.access_token, c.tokenKey), refresh_token_enc: await encrypt(t.refresh_token, c.tokenKey), expires_at: new Date(deps.now() + t.expires_in * 1000).toISOString(), scopes: t.scope ? t.scope.split(' ') : conn.scopes });
  return t.access_token;
}

async function canva(deps: Deps, userId: string, path: string, init: { method?: string; body?: unknown } = {}): Promise<Record<string, unknown>> {
  const token = await accessTokenFor(deps, userId);
  let res: Response;
  try {
    res = await deps.fetch(`${CANVA_API}${path}`, { method: init.method ?? 'GET', headers: { Authorization: `Bearer ${token}`, ...(init.body ? { 'Content-Type': 'application/json' } : {}) }, body: init.body ? JSON.stringify(init.body) : undefined });
  } catch { throw new CanvaError('canva-unavailable', 'Canva is not responding right now. Please try again shortly.', 502); }
  if (!res.ok) throw mapStatus(res.status);
  return (await res.json()) as Record<string, unknown>;
}

/* ------------------------------------------------------------------ validation */
const URL_OK = /^https:\/\/[^\s]{1,1900}$/;
const ID_OK = /^[A-Za-z0-9_-]{3,64}$/;
const clean = (v: unknown, max: number): string => (typeof v === 'string' ? v.replace(/[\u0000-\u001F\u007F]/g, ' ').trim().slice(0, max) : '');
const safeUrl = (v: unknown): string => (typeof v === 'string' && URL_OK.test(v) ? v : '');

type CanvaDesign = { id?: string; title?: string; urls?: { edit_url?: string; view_url?: string }; thumbnail?: { url?: string } };
const toRow = (userId: string, d: CanvaDesign, extra: { service_id?: string; notes?: string; export_url?: string } = {}): DesignRow => ({
  user_id: userId, canva_design_id: clean(d.id, 64), title: clean(d.title, 200), service_id: extra.service_id ?? '', edit_url: safeUrl(d.urls?.edit_url), view_url: safeUrl(d.urls?.view_url), thumbnail_url: safeUrl(d.thumbnail?.url), export_url: extra.export_url ?? '', notes: extra.notes ?? '',
});
const publicDesign = (r: DesignRow) => ({ canvaDesignId: r.canva_design_id, title: r.title, serviceId: r.service_id, editUrl: r.edit_url, viewUrl: r.view_url, thumbnailUrl: r.thumbnail_url, exportUrl: r.export_url, notes: r.notes });

function validSpec(spec: unknown): Record<string, unknown> | null {
  if (!spec || typeof spec !== 'object') return null;
  const s = spec as Record<string, unknown>;
  if (s.kind === 'preset' && (s.name === 'doc' || s.name === 'whiteboard' || s.name === 'presentation')) return { type: 'preset', name: s.name };
  if (s.kind === 'custom' && Number.isInteger(s.width) && Number.isInteger(s.height) && (s.width as number) >= 40 && (s.width as number) <= 8000 && (s.height as number) >= 40 && (s.height as number) <= 8000) return { type: 'custom', width: s.width, height: s.height };
  return null;
}

/* ------------------------------------------------------------------ handler */
export function createHandler(deps: Deps) {
  return async (request: Request): Promise<Response> => {
    const origin = request.headers.get('origin');
    const cors: Record<string, string> = { 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS', Vary: 'Origin' };
    if (origin && deps.allowedOrigins.includes(origin)) cors['Access-Control-Allow-Origin'] = origin;
    const json = (value: unknown, status = 200) => new Response(JSON.stringify(value), { status, headers: { ...cors, 'content-type': 'application/json', 'cache-control': 'no-store' } });
    if (origin && !deps.allowedOrigins.includes(origin)) return json({ error: 'origin not allowed' }, 403);
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    if (request.method !== 'POST') return json({ error: 'method not allowed' }, 405);

    const userId = await deps.userId(request.headers.get('authorization'));
    if (!userId) return json({ error: 'Please sign in first.', code: 'unauthenticated' }, 401);

    let body: Record<string, unknown>;
    try { body = JSON.parse(await request.text()) as Record<string, unknown>; } catch { return json({ error: 'invalid request' }, 400); }
    if (!body || typeof body !== 'object' || Array.isArray(body)) return json({ error: 'invalid request' }, 400);
    const action = body.action;

    try {
      if (action === 'admin-status') {
        if (!(await deps.store.isAdmin(userId))) return json({ error: 'Studio access only.', code: 'forbidden' }, 403);
        return json({ configured: Boolean(deps.config), redirectUri: deps.config?.redirectUri ?? null, scopes: SCOPES, ...(await deps.store.counts()) });
      }
      if (!deps.config) {
        if (action === 'status') return json({ configured: false, connected: false });
        return json({ error: 'Canva integration is not set up yet.', code: 'not-configured' }, 503);
      }
      const c = deps.config;

      switch (action) {
        case 'status': {
          const conn = await deps.store.getConnection(userId);
          return json({ configured: true, connected: Boolean(conn), displayName: conn?.display_name ?? '', scopes: conn?.scopes ?? [], expiresAt: conn?.expires_at ?? null });
        }
        case 'start': {
          const state = randomToken(), verifier = randomToken(48);
          await deps.store.saveState({ state_hash: await sha256Hex(state), user_id: userId, code_verifier_enc: await encrypt(verifier, c.tokenKey), expires_at: new Date(deps.now() + STATE_TTL_MS).toISOString() });
          const url = new URL(CANVA_AUTHORIZE_URL);
          url.search = new URLSearchParams({ code_challenge: await pkceChallenge(verifier), code_challenge_method: 's256', scope: SCOPES.join(' '), response_type: 'code', client_id: c.clientId, state, redirect_uri: c.redirectUri }).toString();
          return json({ authorizeUrl: url.toString() });
        }
        case 'callback': {
          const code = clean(body.code, 2000), state = clean(body.state, 200);
          if (!code || !state) return json({ error: 'Missing code or state.', code: 'bad-request' }, 400);
          const saved = await deps.store.takeState(await sha256Hex(state));
          if (!saved || saved.user_id !== userId || Date.parse(saved.expires_at) < deps.now()) return json({ error: 'This sign-in link is invalid or has expired. Please start the connection again.', code: 'bad-state' }, 400);
          const verifier = await decrypt(saved.code_verifier_enc, c.tokenKey);
          const t = await tokenRequest(deps, c, { grant_type: 'authorization_code', code, code_verifier: verifier, redirect_uri: c.redirectUri });
          let displayName = '', canvaUserId = '';
          const profileRes = await deps.fetch(`${CANVA_API}/users/me/profile`, { headers: { Authorization: `Bearer ${t.access_token}` } }).catch(() => null);
          if (profileRes?.ok) { const p = (await profileRes.json()) as { profile?: { display_name?: string } }; displayName = clean(p.profile?.display_name, 120); }
          const meRes = await deps.fetch(`${CANVA_API}/users/me`, { headers: { Authorization: `Bearer ${t.access_token}` } }).catch(() => null);
          if (meRes?.ok) { const m = (await meRes.json()) as { team_user?: { user_id?: string } }; canvaUserId = clean(m.team_user?.user_id, 100); }
          await deps.store.upsertConnection({ user_id: userId, canva_user_id: canvaUserId, display_name: displayName, scopes: t.scope ? t.scope.split(' ') : SCOPES, access_token_enc: await encrypt(t.access_token, c.tokenKey), refresh_token_enc: await encrypt(t.refresh_token, c.tokenKey), expires_at: new Date(deps.now() + t.expires_in * 1000).toISOString() });
          return json({ connected: true, displayName });
        }
        case 'disconnect': {
          const conn = await deps.store.getConnection(userId);
          if (conn) {
            // Best effort revoke at Canva (VERIFY endpoint); our copy is deleted either way.
            try { const refresh = await decrypt(conn.refresh_token_enc, c.tokenKey); await deps.fetch(`${CANVA_API}/oauth/revoke`, { method: 'POST', headers: { Authorization: basic(c), 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ token: refresh }).toString() }); } catch { /* ignore */ }
            await deps.store.deleteConnection(userId);
          }
          return json({ connected: false });
        }
        case 'list-designs': {
          const saved = await deps.store.listDesigns(userId);
          const q = clean(body.query, 100);
          const data = await canva(deps, userId, `/designs?limit=25${q ? `&query=${encodeURIComponent(q)}` : ''}`);
          const items = (Array.isArray(data.items) ? data.items : []) as CanvaDesign[];
          const savedIds = new Set(saved.map((s) => s.canva_design_id));
          return json({ designs: items.map((d) => ({ ...publicDesign(toRow(userId, d)), saved: savedIds.has(clean(d.id, 64)) })) });
        }
        case 'create-design': {
          const title = clean(body.title, 200) || 'Shrishti design';
          const spec = validSpec(body.spec);
          if (!spec) return json({ error: 'This service has no Canva design size set.', code: 'bad-request' }, 400);
          const data = await canva(deps, userId, '/designs', { method: 'POST', body: { design_type: spec, title } });
          const design = data.design as CanvaDesign | undefined;
          if (!design?.id || !design.urls?.edit_url) return json({ error: 'Canva did not return an edit link.', code: 'canva-unavailable' }, 502);
          const row = toRow(userId, design, { service_id: clean(body.serviceId, 64) });
          await deps.store.upsertDesign(row);
          return json({ design: publicDesign(row) });
        }
        case 'get-design': {
          const id = clean(body.canvaDesignId, 64);
          if (!ID_OK.test(id)) return json({ error: 'Invalid design id.', code: 'bad-request' }, 400);
          // edit links are temporary, so always fetch a fresh one rather than trusting a stored link.
          const data = await canva(deps, userId, `/designs/${encodeURIComponent(id)}`);
          const design = (data.design ?? {}) as CanvaDesign;
          const existing = await deps.store.getDesign(userId, id);
          const row = toRow(userId, { ...design, id }, { service_id: existing?.service_id ?? '', notes: existing?.notes ?? '', export_url: existing?.export_url ?? '' });
          if (existing) await deps.store.upsertDesign(row);
          return json({ design: publicDesign(row) });
        }
        case 'save-design': {
          const id = clean(body.canvaDesignId, 64);
          if (!ID_OK.test(id)) return json({ error: 'Invalid design id.', code: 'bad-request' }, 400);
          const data = await canva(deps, userId, `/designs/${encodeURIComponent(id)}`);
          const existing = await deps.store.getDesign(userId, id);
          const row = toRow(userId, { ...((data.design ?? {}) as CanvaDesign), id }, { service_id: clean(body.serviceId, 64) || existing?.service_id || '', notes: clean(body.notes, 1000) || existing?.notes || '', export_url: existing?.export_url ?? '' });
          await deps.store.upsertDesign(row);
          return json({ design: publicDesign(row) });
        }
        case 'export-start': {
          const id = clean(body.canvaDesignId, 64), type = body.format;
          if (!ID_OK.test(id) || (type !== 'pdf' && type !== 'png' && type !== 'jpg')) return json({ error: 'Invalid export request.', code: 'bad-request' }, 400);
          const data = await canva(deps, userId, '/exports', { method: 'POST', body: { design_id: id, format: { type } } });
          const job = (data.job ?? {}) as { id?: string; status?: string };
          return json({ jobId: clean(job.id, 100), status: clean(job.status, 30) });
        }
        case 'export-status': {
          const jobId = clean(body.jobId, 100);
          if (!ID_OK.test(jobId)) return json({ error: 'Invalid job id.', code: 'bad-request' }, 400);
          const data = await canva(deps, userId, `/exports/${encodeURIComponent(jobId)}`);
          const job = (data.job ?? {}) as { status?: string; urls?: unknown[] };
          const urls = (Array.isArray(job.urls) ? job.urls : []).map(safeUrl).filter(Boolean);
          // The export link is stored only from Canva's own response (never from browser input) and only on the caller's own saved design.
          const designId = clean(body.canvaDesignId, 64);
          if (clean(job.status, 30) === 'success' && urls[0] && ID_OK.test(designId)) {
            const existing = await deps.store.getDesign(userId, designId);
            if (existing) await deps.store.upsertDesign({ ...existing, export_url: urls[0] });
          }
          return json({ status: clean(job.status, 30), urls });
        }
        default:
          return json({ error: 'unknown action' }, 400);
      }
    } catch (error) {
      if (error instanceof CanvaError) return json({ error: error.message, code: error.code }, error.status);
      console.error('[canva] unexpected failure', error instanceof Error ? error.message : 'unknown');
      return json({ error: 'Something went wrong. Please try again.', code: 'server-error' }, 500);
    }
  };
}
