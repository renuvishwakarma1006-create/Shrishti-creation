/**
 * Request handling for `upload-design`: a customer sends ONE picture of their own design, the function checks it
 * and stores it in a PRIVATE bucket with the service role. No public address is ever returned: only the storage
 * path, which the customer sends along with the enquiry. The studio opens it from Admin through a short-lived link.
 *
 * POST { image: "<base64>", website? } -> { ok: true, path: "enquiry/<uuid>.<png|jpg|webp>" }
 *
 * Rules:
 *  - Browser calls only from the allow-listed origins (same list as submit-enquiry).
 *  - The type is decided by the file's first bytes, never by what the caller says.
 *  - At most MAX_BYTES per picture; at most MAX_PER_IP uploads per IP and MAX_GLOBAL in total per WINDOW
 *    (kept in memory per running instance: a best-effort brake, the bucket size limit is the hard one).
 *  - Hidden "website" field: bots fill it in; such requests get a normal-looking success and store nothing.
 */
export const MAX_BYTES = 4 * 1024 * 1024;
export const MAX_BODY_CHARS = Math.ceil((MAX_BYTES * 4) / 3) + 1024;
export const WINDOW_MS = 10 * 60 * 1000;
export const MAX_PER_IP = 6;
export const MAX_GLOBAL = 150;
export const PATH_PATTERN = /^enquiry\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(png|jpg|webp)$/;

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

export type Kind = { ext: 'png' | 'jpg' | 'webp'; contentType: string };

/** PNG, JPEG or WebP by signature; anything else (PDF, SVG, HTML, scripts) is refused. */
export function sniffImage(bytes: Uint8Array): Kind | null {
  if (bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47 && bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a) return { ext: 'png', contentType: 'image/png' };
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return { ext: 'jpg', contentType: 'image/jpeg' };
  if (bytes.length >= 12 && bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 && bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50) return { ext: 'webp', contentType: 'image/webp' };
  return null;
}

export function decodeBase64(value: string): Uint8Array | null {
  const cleaned = value.replace(/^data:[^;]+;base64,/, '');
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(cleaned) || cleaned.length % 4 === 1) return null;
  try {
    const binary = atob(cleaned);
    const out = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
    return out;
  } catch {
    return null;
  }
}

export interface Backend {
  put(path: string, bytes: Uint8Array, contentType: string): Promise<void>;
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
  const hits: { ip: string; at: number }[] = [];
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
      if (declared > MAX_BODY_CHARS) return json({ error: 'The picture is too large (4 MB maximum).' }, 413);
      const raw = await request.text();
      if (raw.length > MAX_BODY_CHARS) return json({ error: 'The picture is too large (4 MB maximum).' }, 413);

      let body: Record<string, unknown>;
      try {
        body = JSON.parse(raw) as Record<string, unknown>;
      } catch {
        return json({ error: 'invalid request' }, 400);
      }
      if (!body || typeof body !== 'object' || Array.isArray(body)) return json({ error: 'invalid request' }, 400);
      if (typeof body.website === 'string' && body.website.trim() !== '') return json({ ok: true, path: `enquiry/${crypto.randomUUID()}.png` });

      const image = typeof body.image === 'string' ? decodeBase64(body.image) : null;
      if (!image) return json({ error: 'Please choose a picture.' }, 400);
      if (image.length > MAX_BYTES) return json({ error: 'The picture is too large (4 MB maximum).' }, 413);
      const kind = sniffImage(image);
      if (!kind) return json({ error: 'Please choose a PNG, JPG or WebP picture.' }, 400);

      const ip = (request.headers.get('cf-connecting-ip') ?? request.headers.get('x-forwarded-for') ?? 'unknown').split(',')[0].trim();
      const t = now();
      while (hits.length && t - hits[0].at > WINDOW_MS) hits.shift();
      if (hits.length >= MAX_GLOBAL || hits.filter((h) => h.ip === ip).length >= MAX_PER_IP) {
        return json({ error: 'Too many uploads just now. Please wait a few minutes or send the link instead.' }, 429);
      }
      hits.push({ ip, at: t });

      const path = `enquiry/${crypto.randomUUID()}.${kind.ext}`;
      await backend.put(path, image, kind.contentType);
      return json({ ok: true, path });
    } catch (error) {
      console.error('[upload-design]', error instanceof Error ? error.message : 'unknown error');
      return json({ error: 'server error' }, 500);
    }
  };
}
