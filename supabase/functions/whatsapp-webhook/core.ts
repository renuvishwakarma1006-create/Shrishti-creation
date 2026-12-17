/**
 * Meta WhatsApp webhook receiver. Pure functions so they can be tested without network or secrets.
 *
 * Secrets (Supabase Edge Function secrets, never in code):
 *   WHATSAPP_VERIFY_TOKEN   the value the owner typed in Meta's Webhook "Verify token" box
 *   WHATSAPP_APP_SECRET     optional: the Meta app secret; when set, every POST must carry a valid X-Hub-Signature-256
 *
 * Nothing is stored. Incoming events are acknowledged with 200 so Meta stops retrying.
 */
const encoder = new TextEncoder();

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/** Meta's subscribe handshake: returns the challenge text when mode and token match, otherwise null. */
export function verifyChallenge(params: URLSearchParams, expectedToken: string | undefined): string | null {
  const expected = expectedToken?.trim();
  if (!expected) return null;
  const mode = params.get('hub.mode');
  const token = params.get('hub.verify_token')?.trim();
  const challenge = params.get('hub.challenge');
  if (mode !== 'subscribe' || !token || !challenge) return null;
  return timingSafeEqual(token, expected) ? challenge : null;
}

export async function signatureValid(rawBody: string, header: string | null, appSecret: string): Promise<boolean> {
  if (!header || !header.startsWith('sha256=')) return false;
  const key = await crypto.subtle.importKey('raw', encoder.encode(appSecret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const mac = new Uint8Array(await crypto.subtle.sign('HMAC', key, encoder.encode(rawBody)));
  const hex = Array.from(mac, (b) => b.toString(16).padStart(2, '0')).join('');
  return timingSafeEqual(hex, header.slice('sha256='.length));
}

export type Env = { verifyToken?: string; appSecret?: string };

export async function handle(req: Request, env: Env): Promise<Response> {
  if (req.method === 'GET') {
    const params = new URL(req.url).searchParams;
    const challenge = verifyChallenge(params, env.verifyToken);
    // Owner-only server log, never the values: helps tell "secret missing" from "text differs".
    if (challenge === null) {
      console.log(`webhook check refused: secret_set=${Boolean(env.verifyToken?.trim())} secret_len=${env.verifyToken?.trim().length ?? 0} sent_len=${params.get('hub.verify_token')?.trim().length ?? 0} mode=${params.get('hub.mode')}`);
    }
    return challenge === null
      ? new Response('forbidden', { status: 403 })
      : new Response(challenge, { status: 200, headers: { 'content-type': 'text/plain' } });
  }
  if (req.method === 'POST') {
    const raw = await req.text();
    if (raw.length > 200_000) return new Response('too large', { status: 413 });
    if (env.appSecret && !(await signatureValid(raw, req.headers.get('x-hub-signature-256'), env.appSecret))) {
      return new Response('invalid signature', { status: 401 });
    }
    return new Response('ok', { status: 200 });
  }
  return new Response('method not allowed', { status: 405 });
}
