/**
 * Razorpay payment logic. Secrets come only from Edge Function secrets (RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, RAZORPAY_WEBHOOK_SECRET).
 *
 * Rules enforced here:
 *  - A payment becomes `paid` ONLY when (a) a webhook's HMAC-SHA256 signature over the RAW body checks out, or (b) on the
 *    customer's return the checkout signature checks out AND Razorpay, asked server to server, confirms the capture (confirmPayment).
 *    The browser's word alone never marks anything paid.
 *  - The amount reported by Razorpay must equal the amount stored when the order was created (paise).
 *  - Each webhook event id is recorded once; a repeat delivery changes nothing.
 *  - No card data ever reaches this code.
 */
const enc = new TextEncoder();

const toHex = (buf: ArrayBuffer): string => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');

export async function hmacSha256Hex(secret: string, message: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return toHex(await crypto.subtle.sign('HMAC', key, enc.encode(message)));
}

/** Constant-time comparison so a wrong signature leaks nothing through timing. */
export function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function verifyWebhookSignature(rawBody: string, signature: string | null, secret: string): Promise<boolean> {
  if (!signature || !secret) return false;
  return safeEqual(await hmacSha256Hex(secret, rawBody), signature.trim().toLowerCase());
}

/** Checkout return signature: HMAC of "order_id|payment_id". Never marks an order paid by itself (see confirmPayment). */
export async function verifyCheckoutSignature(orderId: string, paymentId: string, signature: string | null, secret: string): Promise<boolean> {
  if (!signature || !secret) return false;
  return safeEqual(await hmacSha256Hex(secret, `${orderId}|${paymentId}`), signature.trim().toLowerCase());
}

export const rupeesToPaise = (rupees: number): number => {
  if (!Number.isFinite(rupees) || rupees <= 0) throw new Error('amount must be a positive number');
  return Math.round(rupees * 100);
};

export type PaymentRecord = { provider_order_id: string; amount_paise: number; status: string };
export type PaymentStore = {
  recordEvent(event: { event_id: string; event_type: string; payload: unknown }): Promise<'new' | 'duplicate'>;
  getPayment(providerOrderId: string): Promise<PaymentRecord | null>;
  updatePayment(providerOrderId: string, patch: { status?: string; provider_payment_id?: string; refund_status?: string }): Promise<void>;
  log(level: 'info' | 'warn' | 'error', message: string): Promise<void>;
};

export type WebhookResult = { status: number; body: { ok: boolean; note?: string } };

type RazorpayEvent = { event?: string; payload?: { payment?: { entity?: { id?: string; order_id?: string; amount?: number; status?: string } }; refund?: { entity?: { payment_id?: string; status?: string } } } };

export async function handleWebhook(input: { rawBody: string; signature: string | null; eventId: string | null; secret: string | undefined }, store: PaymentStore): Promise<WebhookResult> {
  if (!input.secret) return { status: 503, body: { ok: false, note: 'payments are not configured' } };
  if (!(await verifyWebhookSignature(input.rawBody, input.signature, input.secret))) {
    await store.log('warn', 'webhook rejected: bad signature');
    return { status: 400, body: { ok: false, note: 'invalid signature' } };
  }
  let event: RazorpayEvent;
  try { event = JSON.parse(input.rawBody) as RazorpayEvent; } catch { return { status: 400, body: { ok: false, note: 'invalid body' } }; }
  const type = event.event ?? '';
  const eventId = input.eventId || `${type}:${event.payload?.payment?.entity?.id ?? ''}`;
  if ((await store.recordEvent({ event_id: eventId, event_type: type, payload: event })) === 'duplicate') return { status: 200, body: { ok: true, note: 'duplicate ignored' } };

  const pay = event.payload?.payment?.entity;
  if (type === 'payment.captured' || type === 'order.paid') {
    if (!pay?.order_id) return { status: 200, body: { ok: true, note: 'no order in event' } };
    const record = await store.getPayment(pay.order_id);
    if (!record) { await store.log('warn', 'captured payment for an unknown order'); return { status: 200, body: { ok: true, note: 'unknown order' } }; }
    if (pay.amount !== record.amount_paise) { await store.log('error', 'amount mismatch: payment not marked paid'); return { status: 200, body: { ok: true, note: 'amount mismatch' } }; }
    await store.updatePayment(pay.order_id, { status: 'paid', provider_payment_id: pay.id });
    return { status: 200, body: { ok: true, note: 'paid' } };
  }
  if (type === 'payment.failed' && pay?.order_id) {
    const record = await store.getPayment(pay.order_id);
    if (record && record.status !== 'paid') await store.updatePayment(pay.order_id, { status: 'failed' });
    return { status: 200, body: { ok: true, note: 'failed recorded' } };
  }
  if (type === 'refund.processed' || type === 'refund.created') {
    const orderId = event.payload?.payment?.entity?.order_id;
    if (orderId) await store.updatePayment(orderId, { status: type === 'refund.processed' ? 'refunded' : 'refund_pending', refund_status: type === 'refund.processed' ? 'processed' : 'requested' });
    return { status: 200, body: { ok: true, note: 'refund recorded' } };
  }
  return { status: 200, body: { ok: true, note: 'event ignored' } };
}

/* ------------------------------------------------------------------ creating a payment (server decides the amount) */
export type QuoteRow = { id: string; order_id: string | null; total_amount: number | string; status: string; valid_until: string | null };
export type PlanResult = { ok: true; amountPaise: number } | { ok: false; status: number; code: string; message: string };

/**
 * The amount is always taken from the studio's quotation, never from the browser. The customer reaches it through a private
 * link the studio created; a draft, withdrawn, rejected or expired quotation can never be paid.
 */
export function planPayment(quote: QuoteRow | null, today: string): PlanResult {
  if (!quote) return { ok: false, status: 404, code: 'no-quotation', message: 'We could not find that quotation. Please ask the studio for a new link.' };
  if (quote.status !== 'sent' && quote.status !== 'approved') return { ok: false, status: 409, code: 'not-approved', message: 'The studio has not approved this quotation for payment.' };
  if (quote.valid_until && quote.valid_until < today) return { ok: false, status: 409, code: 'expired', message: 'This quotation has expired. Please ask the studio for a new one.' };
  if (!quote.order_id) return { ok: false, status: 409, code: 'no-order', message: 'The studio has not linked this quotation to an order yet.' };
  let amountPaise: number;
  try { amountPaise = rupeesToPaise(Number(quote.total_amount)); } catch { return { ok: false, status: 409, code: 'bad-amount', message: 'This quotation has no payable amount.' }; }
  return { ok: true, amountPaise };
}

/** SHA-256 of the private link secret, hex. Only this hash is stored in the database. */
export async function hashToken(token: string): Promise<string> {
  return toHex(await crypto.subtle.digest('SHA-256', enc.encode(token)));
}
export const looksLikeToken = (token: unknown): token is string => typeof token === 'string' && /^[a-f0-9]{64}$/.test(token);

type FetchLike = (url: string, init: { method: string; headers: Record<string, string>; body?: string }) => Promise<{ ok: boolean; status: number; json(): Promise<unknown> }>;

/** Creates the order at Razorpay (server to server, secret key never reaches the browser). */
export async function createRazorpayOrder(fetchFn: FetchLike, keyId: string, keySecret: string, input: { amountPaise: number; receipt: string }): Promise<string> {
  const res = await fetchFn('https://api.razorpay.com/v1/orders', {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Basic ${btoa(`${keyId}:${keySecret}`)}` },
    body: JSON.stringify({ amount: input.amountPaise, currency: 'INR', receipt: input.receipt.slice(0, 40) }),
  });
  const data = (await res.json()) as { id?: string };
  if (!res.ok || !data.id) throw new Error(`razorpay order failed (${res.status})`);
  return data.id;
}


export type ConfirmResult = { paid: boolean; note: string };

/**
 * Called when the customer returns from Razorpay Checkout. Marks the payment paid only when ALL hold:
 *  - the checkout signature (HMAC of "order_id|payment_id" with the key secret) is valid;
 *  - the order is one this server created;
 *  - Razorpay itself, asked server to server, reports the payment as captured, for that order, in INR, for the exact amount stored.
 * Anything else changes nothing (the signed webhook remains the second, independent way to mark it paid).
 */
export async function confirmPayment(fetchFn: FetchLike, keyId: string, keySecret: string, input: { orderId: string; paymentId: string; signature: string | null }, store: PaymentStore): Promise<ConfirmResult> {
  if (!/^order_[A-Za-z0-9]{6,40}$/.test(input.orderId) || !/^pay_[A-Za-z0-9]{6,40}$/.test(input.paymentId)) return { paid: false, note: 'bad-ids' };
  if (!(await verifyCheckoutSignature(input.orderId, input.paymentId, input.signature, keySecret))) { await store.log('warn', 'checkout return rejected: bad signature'); return { paid: false, note: 'bad-signature' }; }
  const record = await store.getPayment(input.orderId);
  if (!record) return { paid: false, note: 'unknown-order' };
  if (record.status === 'paid') return { paid: true, note: 'already-paid' };
  const res = await fetchFn(`https://api.razorpay.com/v1/payments/${input.paymentId}`, { method: 'GET', headers: { authorization: `Basic ${btoa(`${keyId}:${keySecret}`)}` } });
  if (!res.ok) return { paid: false, note: `razorpay-${res.status}` };
  const p = (await res.json()) as { id?: string; order_id?: string; status?: string; amount?: number; currency?: string };
  if (p.id !== input.paymentId || p.order_id !== input.orderId) { await store.log('error', 'checkout return: payment does not belong to this order'); return { paid: false, note: 'order-mismatch' }; }
  if (p.currency !== 'INR' || p.amount !== record.amount_paise) { await store.log('error', 'checkout return: amount mismatch, not marked paid'); return { paid: false, note: 'amount-mismatch' }; }
  if (p.status !== 'captured') return { paid: false, note: `not-captured:${p.status ?? 'unknown'}` };
  await store.updatePayment(input.orderId, { status: 'paid', provider_payment_id: p.id });
  return { paid: true, note: 'paid' };
}

/** Which Razorpay keys are in use, for the owner's Admin screen. Says only test / live / not set; never returns a key. */
export function gatewayMode(keyId: string | undefined, keySecret: string | undefined, webhookSecret: string | undefined): { mode: 'live' | 'test' | 'not-set'; webhook: boolean } {
  const mode = !keyId || !keySecret ? 'not-set' : keyId.startsWith('rzp_live_') ? 'live' : 'test';
  return { mode, webhook: Boolean(webhookSecret) };
}

/** Short, human order reference shown on the receipt, e.g. SCP-9F04DC0D. */
export const orderReference = (orderId: string | null): string | null => (orderId ? `SCP-${orderId.replace(/-/g, '').slice(0, 8).toUpperCase()}` : null);

/* ------------------------------------------------------------------ cart (fixed-price items only; the server sets every price) */
export type CartItemIn = { serviceId: unknown; quantity: unknown };
export type ServicePriceRow = { id: string; title: string; price_from: number | string | null; status: string };
export type CartPlan = { ok: true; totalRupees: number; lines: { service_id: string; title: string; quantity: number; unit_amount: number }[] } | { ok: false; status: number; code: string; message: string };

/** Totals come only from the studio's own prices. A service is sold online when it is active and the owner has set a price. */
export function priceCart(items: CartItemIn[], services: ServicePriceRow[]): CartPlan {
  if (!Array.isArray(items) || items.length === 0 || items.length > 20) return { ok: false, status: 400, code: 'bad-cart', message: 'Your cart is empty or too large.' };
  const lines: { service_id: string; title: string; quantity: number; unit_amount: number }[] = [];
  const seen = new Set<string>();
  for (const item of items) {
    const id = typeof item.serviceId === 'string' ? item.serviceId : '';
    const qty = Number(item.quantity);
    if (!id || seen.has(id) || !Number.isInteger(qty) || qty < 1 || qty > 1000) return { ok: false, status: 400, code: 'bad-cart', message: 'Please check the items and quantities in your cart.' };
    seen.add(id);
    const svc = services.find((x) => x.id === id);
    const unit = svc ? Number(svc.price_from) : NaN;
    if (!svc || svc.status !== 'active' || !Number.isFinite(unit) || unit <= 0) return { ok: false, status: 409, code: 'not-for-sale', message: 'One of the items is not available to buy online. Please send an enquiry for it.' };
    lines.push({ service_id: svc.id, title: svc.title, quantity: qty, unit_amount: unit });
  }
  const totalRupees = Math.round(lines.reduce((sum, l) => sum + l.unit_amount * l.quantity, 0) * 100) / 100;
  return { ok: true, totalRupees, lines };
}
