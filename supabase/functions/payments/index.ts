// Supabase Edge Function: payments (Razorpay webhook receiver plus create-order / verify-payment for signed-in customers). PREPARED, NOT DEPLOYED.
// Secrets: RAZORPAY_WEBHOOK_SECRET (and later RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET for order creation). Set in the Supabase dashboard only.
// Deploy only after the owner activates payments:  supabase functions deploy payments --no-verify-jwt
// (Razorpay cannot send a Supabase JWT; the HMAC signature is the authentication.)
import { createClient } from 'npm:@supabase/supabase-js@2';
import { createRazorpayOrder, handleWebhook, planPayment, verifyCheckoutSignature, type PaymentStore } from './core.ts';

const db = createClient(Deno.env.get('SUPABASE_URL') ?? '', Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '', { auth: { persistSession: false, autoRefreshToken: false } });

const store: PaymentStore = {
  async recordEvent(e) {
    const { error } = await db.from('payment_events').insert(e);
    if (!error) return 'new';
    if (error.code === '23505') return 'duplicate';
    throw new Error(error.message);
  },
  async getPayment(id) {
    const { data, error } = await db.from('payments').select('provider_order_id, amount_paise, status').eq('provider_order_id', id).maybeSingle();
    if (error) throw new Error(error.message);
    return data;
  },
  async updatePayment(id, patch) {
    const { error } = await db.from('payments').update(patch).eq('provider_order_id', id);
    if (error) throw new Error(error.message);
  },
  async log(level, message) { await db.from('integration_logs').insert({ source: 'payments', level, message }); },
};

const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, x-client-info, apikey, content-type', 'access-control-allow-methods': 'POST, OPTIONS' };
const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'content-type': 'application/json' } });

/** Signed-in customer actions. The amount is read from the customer's approved quotation on the server. */
async function customerAction(req: Request, rawBody: string): Promise<Response> {
  const keyId = Deno.env.get('RAZORPAY_KEY_ID'); const keySecret = Deno.env.get('RAZORPAY_KEY_SECRET');
  if (!keyId || !keySecret) return reply(503, { error: 'Online payment is not switched on yet.', code: 'not-configured' });
  const token = (req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '');
  const { data: auth } = token ? await db.auth.getUser(token) : { data: { user: null } };
  const user = auth.user;
  if (!user) return reply(401, { error: 'Please sign in to pay.', code: 'signed-out' });
  let body: { action?: string; quotationId?: string; orderId?: string; paymentId?: string; signature?: string };
  try { body = JSON.parse(rawBody); } catch { return reply(400, { error: 'Invalid request.', code: 'bad-request' }); }

  if (body.action === 'create-order') {
    const { data: quote } = await db.from('quotations').select('id, user_id, order_id, total_amount, status, valid_until').eq('id', String(body.quotationId ?? '')).maybeSingle();
    const plan = planPayment(quote, user.id, new Date().toISOString().slice(0, 10));
    if (!plan.ok) return reply(plan.status, { error: plan.message, code: plan.code });
    const { data: paid } = await db.from('payments').select('id').eq('quotation_id', quote!.id).eq('status', 'paid').limit(1);
    if (paid && paid.length) return reply(409, { error: 'This quotation is already paid.', code: 'already-paid' });
    try {
      const orderId = await createRazorpayOrder(fetch as never, keyId, keySecret, { amountPaise: plan.amountPaise, receipt: quote!.id });
      const { error } = await db.from('payments').insert({ order_id: quote!.order_id, quotation_id: quote!.id, provider: 'razorpay', provider_order_id: orderId, amount_paise: plan.amountPaise, status: 'created' });
      if (error) throw new Error(error.message);
      return reply(200, { keyId, orderId, amountPaise: plan.amountPaise });
    } catch (e) {
      await store.log('error', `create-order failed: ${e instanceof Error ? e.message : 'unknown'}`);
      return reply(502, { error: 'We could not start the payment. Please try again.', code: 'provider-error' });
    }
  }
  if (body.action === 'verify-payment') {
    // Only a signature check for a fast answer; the payment becomes paid ONLY from the signed webhook.
    const ok = await verifyCheckoutSignature(String(body.orderId ?? ''), String(body.paymentId ?? ''), body.signature ?? null, keySecret);
    return reply(200, { verified: ok });
  }
  return reply(400, { error: 'Unknown action.', code: 'bad-request' });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return new Response('method not allowed', { status: 405 });
  const rawBody = await req.text();
  if (!req.headers.get('x-razorpay-signature')) return customerAction(req, rawBody);
  const result = await handleWebhook({ rawBody, signature: req.headers.get('x-razorpay-signature'), eventId: req.headers.get('x-razorpay-event-id'), secret: Deno.env.get('RAZORPAY_WEBHOOK_SECRET') }, store);
  return new Response(JSON.stringify(result.body), { status: result.status, headers: { 'content-type': 'application/json' } });
});
