// Supabase Edge Function: payments. Razorpay webhook receiver plus the customer actions behind a private payment link.
// Secrets (Supabase dashboard only): RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, RAZORPAY_WEBHOOK_SECRET.
// Deployed with verify_jwt off: Razorpay cannot send a Supabase JWT; the HMAC signature authenticates webhooks, and the private link secret authenticates customers.)
import { createClient } from 'npm:@supabase/supabase-js@2';
import { confirmPayment, createRazorpayOrder, gatewayMode, handleWebhook, hashToken, looksLikeToken, orderReference, planPayment, priceCart, type PaymentStore } from './core.ts';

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
    const { error } = await db.from('payments').update({ ...patch, updated_at: new Date().toISOString() }).eq('provider_order_id', id);
    if (error) throw new Error(error.message);
    if (patch.status === 'paid') {
      // Confirmed by the signed webhook or by Razorpay itself (confirmPayment): move the order forward so the studio can start work.
      const { data } = await db.from('payments').select('order_id').eq('provider_order_id', id).maybeSingle();
      if (data?.order_id) await db.from('orders').update({ status: 'confirmed' }).eq('id', data.order_id).in('status', ['enquiry_received', 'awaiting_quotation', 'awaiting_confirmation']);
    }
  },
  async log(level, message) { await db.from('integration_logs').insert({ source: 'payments', level, message }); },
};

const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, x-client-info, apikey, content-type', 'access-control-allow-methods': 'POST, OPTIONS' };
const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'content-type': 'application/json' } });
const QUOTE_COLS = 'id, order_id, service_title, customer_name, base_amount, rush_charge, extra_design_charge, total_amount, quantity_note, notes, status, valid_until';

async function findQuote(token: string) {
  const { data } = await db.from('quotations').select(QUOTE_COLS).eq('access_token_hash', await hashToken(token)).maybeSingle();
  return data as null | { id: string; order_id: string | null; service_title: string; customer_name: string; base_amount: number; rush_charge: number; extra_design_charge: number; total_amount: number; quantity_note: string; notes: string; status: string; valid_until: string | null };
}

async function latestPayment(quotationId: string) {
  const { data } = await db.from('payments').select('status, provider_order_id, provider_payment_id, refund_status, created_at, updated_at').eq('quotation_id', quotationId).order('created_at', { ascending: false }).limit(5);
  const rows = (data ?? []) as { status: string; provider_order_id: string; provider_payment_id: string | null; refund_status: string; updated_at: string }[];
  return rows.find((r) => r.status === 'paid') ?? rows[0] ?? null;
}

/** Cart checkout: prices are read from the studio's services here, never from the browser. Creates the order and an approved quotation, and returns the private link secret. */
async function checkoutCart(rawBody: string): Promise<Response> {
  let b: { items?: { serviceId?: unknown; quantity?: unknown }[]; name?: unknown; phone?: unknown; website?: unknown };
  try { b = JSON.parse(rawBody); } catch { return reply(400, { error: 'Invalid request.', code: 'bad-request' }); }
  if (typeof b.website === 'string' && b.website.trim() !== '') return reply(200, { ok: true });
  const name = typeof b.name === 'string' ? b.name.trim().slice(0, 120) : '';
  const phone = typeof b.phone === 'string' ? b.phone.trim() : '';
  if (!name) return reply(400, { error: 'Please tell us your name.', code: 'bad-customer' });
  if (!/^[+]?[0-9 ]{10,16}$/.test(phone)) return reply(400, { error: 'Please enter a phone number with 10 to 15 digits.', code: 'bad-customer' });
  // Throttle: at most 5 online orders per phone number per hour, so the form cannot be used to flood the studio's order list.
  const since = new Date(Date.now() - 3600_000).toISOString();
  const { count: recent } = await db.from('orders').select('id', { count: 'exact', head: true }).eq('customer_phone', phone).eq('notes', 'Bought online from the cart').gte('created_at', since);
  if ((recent ?? 0) >= 5) return reply(429, { error: 'Too many orders from this number just now. Please try again later or message the studio.', code: 'rate-limited' });
  const ids = (Array.isArray(b.items) ? b.items : []).map((i) => (typeof i.serviceId === 'string' ? i.serviceId : '')).filter(Boolean);
  const { data: svcs, error: svcError } = await db.from('services').select('id, title, price_from, status').in('id', ids.length ? ids : ['-']);
  if (svcError) return reply(503, { error: 'Buying online is not switched on yet. Please send an enquiry.', code: 'not-configured' });
  const plan = priceCart(b.items ?? [], (svcs ?? []) as never);
  if (!plan.ok) return reply(plan.status, { error: plan.message, code: plan.code });
  try {
    const summary = plan.lines.map((l) => `${l.title} x ${l.quantity}`).join(', ').slice(0, 300);
    const { data: order, error: oErr } = await db.from('orders').insert({ customer_name: name, customer_phone: phone, service_title: summary, quantity: String(plan.lines.reduce((n, l) => n + l.quantity, 0)), amount: plan.totalRupees, status: 'awaiting_confirmation', notes: 'Bought online from the cart' }).select('id').single();
    if (oErr || !order) throw new Error(oErr?.message ?? 'order failed');
    const { error: iErr } = await db.from('order_items').insert(plan.lines.map((l) => ({ order_id: order.id, service_id: l.service_id, title: l.title, quantity: String(l.quantity), unit_amount: l.unit_amount })));
    if (iErr) throw new Error(iErr.message);
    const secret = crypto.randomUUID().replaceAll('-', '') + crypto.randomUUID().replaceAll('-', '');
    const { error: qErr } = await db.from('quotations').insert({ order_id: order.id, customer_name: name, service_title: summary, base_amount: plan.totalRupees, status: 'approved', accepted_at: new Date().toISOString(), access_token_hash: await hashToken(secret), quantity_note: `${plan.lines.length} item(s)` });
    if (qErr) throw new Error(qErr.message);
    return reply(200, { token: secret });
  } catch (e) {
    await store.log('error', `checkout-cart failed: ${e instanceof Error ? e.message : 'unknown'}`);
    return reply(502, { error: 'We could not create your order. Please try again.', code: 'provider-error' });
  }
}

/** Customer actions. The secret in the private link is the only credential; no account exists. */
async function customerAction(rawBody: string): Promise<Response> {
  let body: { action?: string; token?: string; orderId?: string; paymentId?: string; signature?: string };
  try { body = JSON.parse(rawBody); } catch { return reply(400, { error: 'Invalid request.', code: 'bad-request' }); }
  if (body.action === 'checkout-cart') return checkoutCart(rawBody);
  if (body.action === 'gateway-status') return reply(200, gatewayMode(Deno.env.get('RAZORPAY_KEY_ID'), Deno.env.get('RAZORPAY_KEY_SECRET'), Deno.env.get('RAZORPAY_WEBHOOK_SECRET')));
  if (!looksLikeToken(body.token)) return reply(404, { error: 'This payment link is not valid. Please ask the studio for a new one.', code: 'no-quotation' });
  const quote = await findQuote(body.token);
  if (!quote) return reply(404, { error: 'This payment link is not valid. Please ask the studio for a new one.', code: 'no-quotation' });

  if (body.action === 'get-quote') {
    const pay = await latestPayment(quote.id);
    const { data: order } = quote.order_id ? await db.from('orders').select('status').eq('id', quote.order_id).maybeSingle() : { data: null };
    return reply(200, { quote: { ...quote, id: undefined, order_id: undefined }, orderStatus: order?.status ?? null, orderRef: orderReference(quote.order_id), payment: pay ? { status: pay.status, reference: pay.provider_payment_id, refundStatus: pay.refund_status, paidAt: pay.status === 'paid' ? pay.updated_at : null } : null });
  }
  if (body.action === 'payment-status') {
    const pay = await latestPayment(quote.id);
    return reply(200, { status: pay?.status ?? 'none' });
  }

  const keyId = Deno.env.get('RAZORPAY_KEY_ID'); const keySecret = Deno.env.get('RAZORPAY_KEY_SECRET');
  if (!keyId || !keySecret) return reply(503, { error: 'Online payment is not switched on yet. Please message the studio.', code: 'not-configured' });

  if (body.action === 'create-order') {
    const plan = planPayment(quote, new Date().toISOString().slice(0, 10));
    if (!plan.ok) return reply(plan.status, { error: plan.message, code: plan.code });
    const existing = await latestPayment(quote.id);
    if (existing?.status === 'paid') return reply(409, { error: 'This quotation is already paid.', code: 'already-paid' });
    try {
      const orderId = await createRazorpayOrder(fetch as never, keyId, keySecret, { amountPaise: plan.amountPaise, receipt: quote.id });
      const { error } = await db.from('payments').insert({ order_id: quote.order_id, quotation_id: quote.id, provider: 'razorpay', provider_order_id: orderId, amount_paise: plan.amountPaise, status: 'created' });
      if (error) throw new Error(error.message);
      await db.from('quotations').update({ status: 'approved', accepted_at: new Date().toISOString() }).eq('id', quote.id).eq('status', 'sent');
      return reply(200, { keyId, orderId, amountPaise: plan.amountPaise });
    } catch (e) {
      await store.log('error', `create-order failed: ${e instanceof Error ? e.message : 'unknown'}`);
      return reply(502, { error: 'We could not start the payment. Please try again.', code: 'provider-error' });
    }
  }
  if (body.action === 'verify-payment') {
    // The customer's return from Razorpay. Paid only after the signature checks out AND Razorpay itself confirms a captured
    // payment for this order and amount (confirmPayment). The order must be one created for THIS private link.
    const orderId = String(body.orderId ?? '');
    const { data: own } = await db.from('payments').select('id').eq('quotation_id', quote.id).eq('provider_order_id', orderId).maybeSingle();
    if (!own) return reply(200, { verified: false, note: 'unknown-order' });
    try {
      const r = await confirmPayment(fetch as never, keyId, keySecret, { orderId, paymentId: String(body.paymentId ?? ''), signature: body.signature ?? null }, store);
      return reply(200, { verified: r.paid, note: r.note });
    } catch (e) {
      await store.log('error', `verify-payment failed: ${e instanceof Error ? e.message : 'unknown'}`);
      return reply(200, { verified: false, note: 'check-failed' });
    }
  }
  return reply(400, { error: 'Unknown action.', code: 'bad-request' });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return new Response('method not allowed', { status: 405 });
  const rawBody = await req.text();
  if (!req.headers.get('x-razorpay-signature')) return customerAction(rawBody);
  const result = await handleWebhook({ rawBody, signature: req.headers.get('x-razorpay-signature'), eventId: req.headers.get('x-razorpay-event-id'), secret: Deno.env.get('RAZORPAY_WEBHOOK_SECRET') }, store);
  return new Response(JSON.stringify(result.body), { status: result.status, headers: { 'content-type': 'application/json' } });
});
