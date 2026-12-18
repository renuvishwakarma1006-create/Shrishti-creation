/**
 * Request handling for `submit-enquiry`, separated from Deno/Supabase so it can be tested with a fake
 * backend. The real backend (service-role client) lives in index.ts and never leaves the Edge Function.
 *
 * POST { customerName, customerPhone, productId, productName, templateName, quantity, printOptions,
 *        notes, previewUrl, shareToken?, projectId?, website? }  ->  { ok: true, id }
 *
 * Rules:
 *  - Browser calls are accepted only from the allow-listed origins.
 *  - Every field is validated and size-capped; unknown fields are ignored.
 *  - id, created_at, status and channel are set by the server, never taken from the caller.
 *  - A share token + project id are linked only when BOTH match a real design; otherwise the enquiry is
 *    still stored, unlinked (a customer whose design never reached the database can still enquire).
 *  - Hidden "website" field: bots fill it in, people never see it. Such requests get a normal-looking
 *    success and store nothing.
 *  - Throttle: at most MAX_PER_PHONE enquiries per phone number and MAX_GLOBAL in total per WINDOW.
 */
export interface EnquiryRow {
  id: string;
  created_at: string;
  project_id: string | null;
  share_token: string | null;
  customer_name: string;
  customer_phone: string;
  product_id: string;
  product_name: string;
  template_name: string;
  quantity: string;
  print_options: { label: string; value: string }[];
  notes: string;
  preview_url: string;
  product_image: string;
  product_details: string;
  /** Storage path of a picture the customer uploaded (upload-design). Left out of the row when there is none. */
  design_file?: string;
  channel: 'whatsapp';
  status: 'new';
  /** Only present when LINK_ENQUIRIES_TO_USER is on (needs migration 003) and the caller is signed in. */
  user_id?: string;
}

export interface Backend {
  /** True when a design with this id AND share token exists. */
  projectMatches(id: string, token: string): Promise<boolean>;
  /** Enquiries created since `sinceIso`; filtered to one phone number when `phone` is given. */
  countSince(sinceIso: string, phone?: string): Promise<number>;
  insert(row: EnquiryRow): Promise<void>;
  /** Best-effort WhatsApp acknowledgement. Must never throw into the request; the result is only reported. */
  acknowledge?(row: EnquiryRow): Promise<'sent' | 'not-configured' | 'failed'>;
  /** Optional: id of the signed-in customer from the Authorization header, or null. Absent when linking is switched off. */
  userFromAuth?(authorization: string | null): Promise<string | null>;
}

export const DEFAULT_ALLOWED_ORIGINS = [
  'https://shrishti-creation.vercel.app',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:4173',
  'http://127.0.0.1:4173',
];

export function parseAllowedOrigins(extra: string | undefined | null): string[] {
  const added = (extra ?? '')
    .split(',')
    .map((value) => value.trim().replace(/\/+$/, ''))
    .filter((value) => /^https?:\/\/[^\s/*]+$/i.test(value));
  return [...new Set([...DEFAULT_ALLOWED_ORIGINS, ...added])];
}

/** Exactly what upload-design hands out: nothing else may ever be stored or later signed. */
export const DESIGN_FILE_PATTERN = /^enquiry\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(png|jpg|webp)$/;
export const MAX_BODY_BYTES = 20_000;
export const WINDOW_MS = 10 * 60 * 1000;
export const MAX_PER_PHONE = 3;
export const MAX_GLOBAL = 120;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TOKEN = /^[A-Za-z0-9_-]{6,80}$/;
// eslint-disable-next-line no-control-regex
const CONTROL = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;

function text(value: unknown, max: number, allowNewlines = false): string | null {
  if (value === undefined || value === null) return '';
  if (typeof value !== 'string') return null;
  const cleaned = (allowNewlines ? value : value.replace(/[\r\n\t]+/g, ' ')).replace(CONTROL, '').trim();
  return cleaned.length > max ? null : cleaned;
}

/** Digits with an optional leading +; 10 to 15 digits. Returns the cleaned number or null. */
export function cleanPhone(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const stripped = value.replace(/[\s().-]/g, '');
  return /^\+?\d{10,15}$/.test(stripped) ? stripped : null;
}

/** "", an in-site path ("/preview/..."), or an https link. Never javascript:, data: or protocol-relative. */
export function cleanPreviewUrl(value: unknown): string | null {
  if (value === undefined || value === null || value === '') return '';
  if (typeof value !== 'string' || value.length > 2000 || /[\s\u0000-\u001F]/.test(value)) return null;
  if (/^\/(?!\/)[A-Za-z0-9\-._~%/?=&#]*$/.test(value)) return value;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' ? value : null;
  } catch {
    return null;
  }
}

export type Parsed = { ok: true; row: Omit<EnquiryRow, 'id' | 'created_at'>; projectId: string | null; token: string | null } | { ok: false; error: string };

export function parseEnquiry(body: Record<string, unknown>): Parsed {
  // The enquiry form does not require a name or phone (3 of 5 live enquiries have no phone), so both are optional;
  // when a phone IS given it must be valid.
  const name = text(body.customerName, 80);
  const rawPhone = typeof body.customerPhone === 'string' ? body.customerPhone.trim() : body.customerPhone;
  const phone = rawPhone === undefined || rawPhone === null || rawPhone === '' ? '' : cleanPhone(rawPhone);
  const productId = text(body.productId, 64);
  const productName = text(body.productName, 200);
  const templateName = text(body.templateName, 200);
  const quantity = text(body.quantity, 100);
  const notes = text(body.notes, 2000, true);
  const previewUrl = cleanPreviewUrl(body.previewUrl);
  // Product photo link (https or in-site path only; a data: picture is never stored) and a short description.
  const productImage = cleanPreviewUrl(body.productImage);
  const productDetails = text(body.productDetails, 600, true);
  const designFile = body.designFile === undefined || body.designFile === null || body.designFile === '' ? '' : typeof body.designFile === 'string' && DESIGN_FILE_PATTERN.test(body.designFile) ? body.designFile : null;

  if (name === null) return { ok: false, error: 'Your name is too long (80 characters maximum).' };
  if (phone === null) return { ok: false, error: 'Please enter a valid phone number (10 to 15 digits) or leave it empty.' };
  if (productId === null || productName === null || templateName === null || quantity === null) return { ok: false, error: 'Some details are too long or invalid.' };
  if (productName === '') return { ok: false, error: 'Please choose what you need.' };
  if (notes === null) return { ok: false, error: 'Notes are too long (2000 characters maximum).' };
  if (previewUrl === null) return { ok: false, error: 'Invalid preview link.' };
  if (productImage === null) return { ok: false, error: 'Invalid product photo link.' };
  if (productDetails === null) return { ok: false, error: 'Product details are too long (600 characters maximum).' };
  if (designFile === null) return { ok: false, error: 'Invalid design picture.' };

  const rawOptions = body.printOptions ?? [];
  if (!Array.isArray(rawOptions) || rawOptions.length > 20) return { ok: false, error: 'Invalid print options.' };
  const printOptions: { label: string; value: string }[] = [];
  for (const item of rawOptions) {
    if (!item || typeof item !== 'object') return { ok: false, error: 'Invalid print options.' };
    const label = text((item as Record<string, unknown>).label, 100);
    const value = text((item as Record<string, unknown>).value, 100);
    if (label === null || value === null) return { ok: false, error: 'Invalid print options.' };
    printOptions.push({ label, value });
  }

  const projectId = typeof body.projectId === 'string' && UUID.test(body.projectId) ? body.projectId : null;
  const token = typeof body.shareToken === 'string' && TOKEN.test(body.shareToken) ? body.shareToken : null;

  return {
    ok: true,
    projectId,
    token,
    row: {
      project_id: null,
      share_token: null,
      customer_name: name,
      customer_phone: phone,
      product_id: productId,
      product_name: productName,
      template_name: templateName,
      quantity,
      print_options: printOptions,
      notes,
      preview_url: previewUrl,
      product_image: productImage,
      product_details: productDetails,
      ...(designFile ? { design_file: designFile } : {}),
      channel: 'whatsapp',
      status: 'new',
    },
  };
}

function corsHeaders(origin: string | null, allowed: string[]): Record<string, string> {
  const headers: Record<string, string> = {
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Max-Age': '600',
    Vary: 'Origin',
  };
  if (origin && allowed.includes(origin)) headers['Access-Control-Allow-Origin'] = origin;
  return headers;
}

export function createHandler(backend: Backend, allowedOrigins: string[] = DEFAULT_ALLOWED_ORIGINS, now: () => number = Date.now) {
  return async (request: Request): Promise<Response> => {
    const origin = request.headers.get('origin');
    const cors = corsHeaders(origin, allowedOrigins);
    const json = (value: unknown, status = 200): Response =>
      new Response(JSON.stringify(value), { status, headers: { ...cors, 'content-type': 'application/json', 'cache-control': 'no-store' } });

    if (origin && !allowedOrigins.includes(origin)) return json({ error: 'origin not allowed' }, 403);
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    if (request.method !== 'POST') return json({ error: 'method not allowed' }, 405);

    try {
      const declared = Number(request.headers.get('content-length') ?? '0');
      if (declared > MAX_BODY_BYTES) return json({ error: 'request too large' }, 413);
      const raw = await request.text();
      if (raw.length > MAX_BODY_BYTES) return json({ error: 'request too large' }, 413);

      let body: Record<string, unknown>;
      try {
        body = JSON.parse(raw) as Record<string, unknown>;
      } catch {
        return json({ error: 'invalid request' }, 400);
      }
      if (!body || typeof body !== 'object' || Array.isArray(body)) return json({ error: 'invalid request' }, 400);

      // Honeypot: pretend it worked.
      if (typeof body.website === 'string' && body.website.trim() !== '') return json({ ok: true, id: crypto.randomUUID() });

      const parsed = parseEnquiry(body);
      if (!parsed.ok) return json({ error: parsed.error }, 400);

      const since = new Date(now() - WINDOW_MS).toISOString();
      const phone = parsed.row.customer_phone;
      const [byPhone, total] = await Promise.all([phone ? backend.countSince(since, phone) : Promise.resolve(0), backend.countSince(since)]);
      if (byPhone >= MAX_PER_PHONE || total >= MAX_GLOBAL) {
        return json({ error: 'Too many enquiries just now. Please wait a few minutes or message us on WhatsApp.' }, 429);
      }

      const linked = parsed.projectId && parsed.token ? await backend.projectMatches(parsed.projectId, parsed.token) : false;
      const row: EnquiryRow = {
        ...parsed.row,
        id: crypto.randomUUID(),
        created_at: new Date(now()).toISOString(),
        project_id: linked ? parsed.projectId : null,
        share_token: linked ? parsed.token : null,
      };
      if (backend.userFromAuth) {
        const uid = await backend.userFromAuth(request.headers.get('authorization')).catch(() => null);
        if (uid) row.user_id = uid;
      }
      await backend.insert(row);
      // The enquiry is already stored; the acknowledgement can never make the request fail.
      let ack: 'sent' | 'not-configured' | 'failed' = 'not-configured';
      if (backend.acknowledge && row.customer_phone) {
        try {
          ack = await backend.acknowledge(row);
        } catch {
          ack = 'failed';
        }
      }
      return json({ ok: true, id: row.id, ack });
    } catch (error) {
      console.error('[submit-enquiry]', error instanceof Error ? error.message : 'unknown error');
      return json({ error: 'server error' }, 500);
    }
  };
}
