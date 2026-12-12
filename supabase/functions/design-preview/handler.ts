import { MAX_BODY_BYTES, TOKEN_PATTERN, UUID_PATTERN, parseImageDataUrl } from './validate.ts';

/**
 * Request handling for `design-preview`, separated from Deno/Supabase so it can be tested with a
 * fake backend. The real backend (service-role client) lives in index.ts and never leaves the
 * Edge Function: the browser only ever holds the publishable key.
 *
 * POST { token, projectId, dataUrl, label? }  -> stores the preview for THAT project
 * GET  ?token=...  or POST { action: 'url', token } -> { url } short-lived signed URL for that project
 *
 * Security rules:
 *  - Every request must present a share token that matches the project in the database. The storage
 *    path is built from the project id the DATABASE returns, never from caller input, so one
 *    customer can never write to or read another customer's preview.
 *  - Unknown project, wrong token and malformed values all return the same generic 404.
 *  - Only real PNG / JPEG / WebP images up to 4 MB are accepted (checked by magic bytes).
 */
export interface Backend {
  /** Row whose id AND share_token both match, or null. */
  findProject(id: string, token: string): Promise<{ id: string } | null>;
  findProjectByToken(token: string): Promise<{ id: string } | null>;
  upload(path: string, bytes: Uint8Array, contentType: string): Promise<void>;
  setPreviewMarker(projectId: string, marker: string): Promise<void>;
  recordAsset(projectId: string, path: string, label: string): Promise<void>;
  /** Signed URL, or null when the object does not exist. */
  sign(path: string, seconds: number): Promise<string | null>;
}

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
};

const SIGNED_URL_SECONDS = 60 * 60;

function json(value: unknown, status = 200): Response {
  return new Response(JSON.stringify(value), { status, headers: { ...CORS, 'content-type': 'application/json', 'cache-control': 'no-store' } });
}
const NOT_AUTHORISED = () => json({ error: 'not authorised' }, 404);

export function previewPath(projectId: string): string {
  return `${projectId}/preview.png`;
}
export function previewMarker(projectId: string): string {
  return `storage:${previewPath(projectId)}`;
}

export function createHandler(backend: Backend) {
  return async (request: Request): Promise<Response> => {
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });

    try {
      const signFor = async (token: string): Promise<Response> => {
        if (!TOKEN_PATTERN.test(token)) return NOT_AUTHORISED();
        const project = await backend.findProjectByToken(token);
        if (!project || !UUID_PATTERN.test(project.id)) return NOT_AUTHORISED();
        const url = await backend.sign(previewPath(project.id), SIGNED_URL_SECONDS);
        return url ? json({ url }) : json({ error: 'no preview' }, 404);
      };

      if (request.method === 'GET') return signFor(new URL(request.url).searchParams.get('token') ?? '');

      if (request.method === 'POST') {
        const declared = Number(request.headers.get('content-length') ?? '0');
        if (declared > MAX_BODY_BYTES) return json({ error: 'image too large' }, 413);
        const text = await request.text();
        if (text.length > MAX_BODY_BYTES) return json({ error: 'image too large' }, 413);

        let body: Record<string, unknown>;
        try {
          body = JSON.parse(text) as Record<string, unknown>;
        } catch {
          return json({ error: 'invalid request' }, 400);
        }
        if (!body || typeof body !== 'object') return json({ error: 'invalid request' }, 400);
        // { action: 'url', token } -> short-lived signed URL (same rules as GET).
        if (body.action === 'url') return signFor(typeof body.token === 'string' ? body.token : '');
        const { token, projectId, dataUrl } = body;
        if (typeof token !== 'string' || !TOKEN_PATTERN.test(token) || typeof projectId !== 'string' || !UUID_PATTERN.test(projectId)) {
          return NOT_AUTHORISED();
        }

        // Authorise BEFORE looking at the image, so unauthenticated callers learn nothing else.
        const project = await backend.findProject(projectId, token);
        if (!project) return NOT_AUTHORISED();

        const parsed = parseImageDataUrl(dataUrl);
        if (!parsed.ok) {
          return json({ error: parsed.error === 'too-large' ? 'image too large' : 'unsupported image' }, parsed.error === 'too-large' ? 413 : 415);
        }

        // The path comes from the database row, not from the request.
        const path = previewPath(project.id);
        await backend.upload(path, parsed.image.bytes, parsed.image.mime);
        await backend.setPreviewMarker(project.id, previewMarker(project.id));
        const label = typeof body.label === 'string' ? body.label.slice(0, 200) : '';
        await backend.recordAsset(project.id, path, label);
        return json({ ok: true, marker: previewMarker(project.id) });
      }

      return json({ error: 'method not allowed' }, 405);
    } catch (error) {
      console.error('[design-preview]', error instanceof Error ? error.message : 'unknown error');
      return json({ error: 'server error' }, 500);
    }
  };
}
