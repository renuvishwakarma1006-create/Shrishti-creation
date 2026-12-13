// Supabase Edge Function: whatsapp-ack  (INTERNAL ONLY)
//
// The website no longer calls this function: the acknowledgement is sent by `submit-enquiry` itself, right
// after a validated, throttled enquiry has been stored, so a browser can never ask for a message to an
// arbitrary number. This function remains for trusted server-side callers (for example an n8n workflow) and
// refuses everything unless the caller presents the shared secret INTERNAL_FUNCTION_SECRET in the
// `x-internal-secret` header. With no secret configured it is closed (503). It has no CORS headers at all.
//
// Secrets: INTERNAL_FUNCTION_SECRET, plus the WhatsApp secrets listed in ../submit-enquiry/whatsapp.ts
// Deploy:  supabase functions deploy whatsapp-ack --no-verify-jwt
import { configFromEnv, sendAck } from '../submit-enquiry/whatsapp.ts';

function json(value: unknown, status = 200): Response {
  return new Response(JSON.stringify(value), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
}

function safeEqual(a: string, b: string): boolean {
  const x = new TextEncoder().encode(a);
  const y = new TextEncoder().encode(b);
  let diff = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i += 1) diff |= (x[i] ?? 0) ^ (y[i] ?? 0);
  return diff === 0;
}

export async function handle(request: Request, secret: string | undefined, env: (key: string) => string | undefined): Promise<Response> {
  if (!secret) return json({ sent: false, reason: 'closed' }, 503);
  if (request.method !== 'POST') return json({ sent: false, reason: 'method-not-allowed' }, 405);
  if (request.headers.get('origin')) return json({ sent: false, reason: 'forbidden' }, 403);
  if (!safeEqual(request.headers.get('x-internal-secret') ?? '', secret)) return json({ sent: false, reason: 'forbidden' }, 403);
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return json({ sent: false, reason: 'invalid-json' }, 400);
  }
  const str = (v: unknown) => (typeof v === 'string' ? v : '');
  const result = await sendAck(
    { phone: str(body.phone), customerName: str(body.customerName), productName: str(body.productName), templateName: str(body.templateName), studioName: str(body.studioName) },
    configFromEnv((key) => env(key)),
  );
  return json({ sent: result === 'sent', reason: result === 'sent' ? undefined : result });
}

if (typeof Deno !== 'undefined' && 'serve' in Deno) {
  Deno.serve((request) => handle(request, Deno.env.get('INTERNAL_FUNCTION_SECRET'), (key) => Deno.env.get(key)));
}
