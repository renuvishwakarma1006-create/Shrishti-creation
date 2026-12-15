import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { handleWebhook, hmacSha256Hex, rupeesToPaise, safeEqual, verifyCheckoutSignature, verifyWebhookSignature, type PaymentStore } from '../core.ts';

const SECRET = 'test-webhook-secret';
const sign = (body: string, secret = SECRET) => createHmac('sha256', secret).update(body).digest('hex');

function fakeStore(initial: { id: string; amount: number; status?: string }[]) {
  const payments = new Map(initial.map((p) => [p.id, { provider_order_id: p.id, amount_paise: p.amount, status: p.status ?? 'created', provider_payment_id: '' as string | undefined }]));
  const events = new Set<string>(); const logs: string[] = [];
  const store: PaymentStore = {
    async recordEvent(e) { if (events.has(e.event_id)) return 'duplicate'; events.add(e.event_id); return 'new'; },
    async getPayment(id) { const p = payments.get(id); return p ? { provider_order_id: p.provider_order_id, amount_paise: p.amount_paise, status: p.status } : null; },
    async updatePayment(id, patch) { const p = payments.get(id)!; Object.assign(p, patch); },
    async log(level, message) { logs.push(`${level}:${message}`); },
  };
  return { store, payments, events, logs };
}
const captured = (orderId: string, amount: number) => JSON.stringify({ event: 'payment.captured', payload: { payment: { entity: { id: 'pay_1', order_id: orderId, amount, status: 'captured' } } } });

test('HMAC matches the reference implementation', async () => { assert.equal(await hmacSha256Hex('k', 'm'), createHmac('sha256', 'k').update('m').digest('hex')); });
test('safeEqual', () => { assert.ok(safeEqual('abc', 'abc')); assert.ok(!safeEqual('abc', 'abd')); assert.ok(!safeEqual('abc', 'ab')); });
test('webhook signature: valid, wrong, missing, wrong secret', async () => {
  const body = '{"a":1}';
  assert.ok(await verifyWebhookSignature(body, sign(body), SECRET));
  assert.ok(!(await verifyWebhookSignature(body, sign(body + ' '), SECRET)));
  assert.ok(!(await verifyWebhookSignature(body, null, SECRET)));
  assert.ok(!(await verifyWebhookSignature(body, sign(body, 'other'), SECRET)));
  assert.ok(!(await verifyWebhookSignature(body, sign(body), '')));
});
test('checkout signature is order_id|payment_id', async () => {
  const sig = createHmac('sha256', 'ks').update('order_1|pay_1').digest('hex');
  assert.ok(await verifyCheckoutSignature('order_1', 'pay_1', sig, 'ks'));
  assert.ok(!(await verifyCheckoutSignature('order_1', 'pay_2', sig, 'ks')));
});
test('rupeesToPaise rounds and rejects bad amounts', () => { assert.equal(rupeesToPaise(1350.5), 135050); assert.throws(() => rupeesToPaise(0)); assert.throws(() => rupeesToPaise(NaN)); assert.throws(() => rupeesToPaise(-3)); });

test('not configured -> 503, nothing recorded', async () => {
  const f = fakeStore([{ id: 'o1', amount: 100 }]); const body = captured('o1', 100);
  const r = await handleWebhook({ rawBody: body, signature: sign(body), eventId: 'e1', secret: undefined }, f.store);
  assert.equal(r.status, 503); assert.equal(f.events.size, 0);
});
test('bad signature -> 400 and the payment is NOT paid', async () => {
  const f = fakeStore([{ id: 'o1', amount: 100 }]); const body = captured('o1', 100);
  const r = await handleWebhook({ rawBody: body, signature: 'deadbeef', eventId: 'e1', secret: SECRET }, f.store);
  assert.equal(r.status, 400); assert.equal(f.payments.get('o1')!.status, 'created'); assert.equal(f.events.size, 0);
});
test('valid captured webhook marks paid once; replay is ignored', async () => {
  const f = fakeStore([{ id: 'o1', amount: 100 }]); const body = captured('o1', 100);
  const r1 = await handleWebhook({ rawBody: body, signature: sign(body), eventId: 'e1', secret: SECRET }, f.store);
  assert.equal(r1.body.note, 'paid'); assert.equal(f.payments.get('o1')!.status, 'paid'); assert.equal(f.payments.get('o1')!.provider_payment_id, 'pay_1');
  f.payments.get('o1')!.status = 'created';
  const r2 = await handleWebhook({ rawBody: body, signature: sign(body), eventId: 'e1', secret: SECRET }, f.store);
  assert.equal(r2.body.note, 'duplicate ignored'); assert.equal(f.payments.get('o1')!.status, 'created');
});
test('amount mismatch is not marked paid and is logged', async () => {
  const f = fakeStore([{ id: 'o1', amount: 100 }]); const body = captured('o1', 99);
  const r = await handleWebhook({ rawBody: body, signature: sign(body), eventId: 'e1', secret: SECRET }, f.store);
  assert.equal(r.body.note, 'amount mismatch'); assert.equal(f.payments.get('o1')!.status, 'created'); assert.ok(f.logs.some((l) => l.startsWith('error')));
});
test('unknown order is ignored safely', async () => {
  const f = fakeStore([]); const body = captured('nope', 100);
  const r = await handleWebhook({ rawBody: body, signature: sign(body), eventId: 'e1', secret: SECRET }, f.store);
  assert.equal(r.status, 200); assert.equal(r.body.note, 'unknown order');
});
test('failed event never downgrades a paid payment', async () => {
  const f = fakeStore([{ id: 'o1', amount: 100, status: 'paid' }]);
  const body = JSON.stringify({ event: 'payment.failed', payload: { payment: { entity: { id: 'p', order_id: 'o1', amount: 100 } } } });
  await handleWebhook({ rawBody: body, signature: sign(body), eventId: 'e2', secret: SECRET }, f.store);
  assert.equal(f.payments.get('o1')!.status, 'paid');
});
test('failed event on an unpaid payment is recorded', async () => {
  const f = fakeStore([{ id: 'o1', amount: 100 }]);
  const body = JSON.stringify({ event: 'payment.failed', payload: { payment: { entity: { id: 'p', order_id: 'o1', amount: 100 } } } });
  await handleWebhook({ rawBody: body, signature: sign(body), eventId: 'e3', secret: SECRET }, f.store);
  assert.equal(f.payments.get('o1')!.status, 'failed');
});
test('refund processed records refund status', async () => {
  const f = fakeStore([{ id: 'o1', amount: 100, status: 'paid' }]);
  const body = JSON.stringify({ event: 'refund.processed', payload: { payment: { entity: { id: 'p', order_id: 'o1' } } } });
  await handleWebhook({ rawBody: body, signature: sign(body), eventId: 'e4', secret: SECRET }, f.store);
  assert.equal(f.payments.get('o1')!.status, 'refunded');
});
test('garbage JSON with a valid signature -> 400', async () => {
  const f = fakeStore([]); const body = 'not json';
  const r = await handleWebhook({ rawBody: body, signature: sign(body), eventId: 'e5', secret: SECRET }, f.store);
  assert.equal(r.status, 400);
});

import { createRazorpayOrder, hashToken, looksLikeToken, planPayment } from '../core.ts';
const quote = { id: 'q1', order_id: 'o1', total_amount: '1250.50', status: 'sent', valid_until: null };
test('planPayment: amount comes from the studio quotation, in paise', () => {
  assert.deepEqual(planPayment(quote, '2026-12-16'), { ok: true, amountPaise: 125050 });
  assert.deepEqual(planPayment({ ...quote, status: 'approved' }, '2026-12-16'), { ok: true, amountPaise: 125050 });
});
test('planPayment refuses drafts, withdrawn, rejected, expired, unlinked and zero quotations', () => {
  const code = (q: typeof quote | null) => { const r = planPayment(q, '2026-12-16'); return r.ok ? 'ok' : r.code; };
  assert.equal(code(null), 'no-quotation');
  assert.equal(code({ ...quote, status: 'draft' }), 'not-approved');
  assert.equal(code({ ...quote, status: 'expired' }), 'not-approved');
  assert.equal(code({ ...quote, status: 'rejected' }), 'not-approved');
  assert.equal(code({ ...quote, valid_until: '2026-12-01' }), 'expired');
  assert.equal(code({ ...quote, order_id: null }), 'no-order');
  assert.equal(code({ ...quote, total_amount: 0 }), 'bad-amount');
});
test('link secrets are 64 hex characters and stored only as a SHA-256 hash', async () => {
  assert.ok(looksLikeToken('a'.repeat(64)));
  assert.ok(!looksLikeToken('short') && !looksLikeToken(42) && !looksLikeToken('G'.repeat(64)));
  const { createHash } = await import('node:crypto');
  assert.equal(await hashToken('abc'), createHash('sha256').update('abc').digest('hex'));
});
test('createRazorpayOrder sends amount in paise with basic auth and returns the order id', async () => {
  let seen: { url: string; init: { headers: Record<string, string>; body: string } } | null = null;
  const id = await createRazorpayOrder(async (url, init) => { seen = { url, init }; return { ok: true, status: 200, json: async () => ({ id: 'order_X' }) }; }, 'key', 'secret', { amountPaise: 5000, receipt: 'r1' });
  assert.equal(id, 'order_X');
  assert.equal(seen!.url, 'https://api.razorpay.com/v1/orders');
  assert.equal(seen!.init.headers.authorization, `Basic ${btoa('key:secret')}`);
  assert.deepEqual(JSON.parse(seen!.init.body), { amount: 5000, currency: 'INR', receipt: 'r1' });
  await assert.rejects(createRazorpayOrder(async () => ({ ok: false, status: 401, json: async () => ({}) }), 'k', 's', { amountPaise: 1, receipt: 'r' }), /razorpay order failed/);
});

import { priceCart } from '../core.ts';
const svcs = [{ id: 'a', title: 'Visiting cards', price_from: 300, price_is_fixed: true, status: 'active' }, { id: 'b', title: 'Poster', price_from: 150, price_is_fixed: false, status: 'active' }, { id: 'c', title: 'Old', price_from: 50, price_is_fixed: true, status: 'inactive' }];
test('priceCart uses the studio price and ignores anything the browser says', () => {
  const r = priceCart([{ serviceId: 'a', quantity: 3, price: 1 } as never], svcs);
  assert.ok(r.ok && r.totalRupees === 900 && r.lines[0].unit_amount === 300);
});
test('priceCart refuses non-fixed, inactive, unknown, duplicate and bad quantities', () => {
  const code = (items: never[]) => { const r = priceCart(items, svcs); return r.ok ? 'ok' : r.code; };
  assert.equal(code([{ serviceId: 'b', quantity: 1 }] as never[]), 'not-for-sale');
  assert.equal(code([{ serviceId: 'c', quantity: 1 }] as never[]), 'not-for-sale');
  assert.equal(code([{ serviceId: 'zzz', quantity: 1 }] as never[]), 'not-for-sale');
  assert.equal(code([{ serviceId: 'a', quantity: 1 }, { serviceId: 'a', quantity: 1 }] as never[]), 'bad-cart');
  assert.equal(code([{ serviceId: 'a', quantity: 0 }] as never[]), 'bad-cart');
  assert.equal(code([{ serviceId: 'a', quantity: 1.5 }] as never[]), 'bad-cart');
  assert.equal(code([] as never[]), 'bad-cart');
});
