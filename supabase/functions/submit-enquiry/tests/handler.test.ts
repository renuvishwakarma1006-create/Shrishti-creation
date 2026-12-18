// Run with:  node --experimental-strip-types --test supabase/functions/submit-enquiry/tests/handler.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHandler, parseEnquiry, cleanPhone, cleanPreviewUrl, MAX_PER_PHONE, MAX_GLOBAL, type Backend, type EnquiryRow } from '../handler.ts';

const PID = '11111111-1111-1111-1111-111111111111';
const TOKEN = 'token-for-A-1234';

function fake(opts: { perPhone?: number; global?: number } = {}) {
  const inserted: EnquiryRow[] = [];
  const backend: Backend = {
    async projectMatches(id, token) { return id === PID && token === TOKEN; },
    async countSince(_s, phone) { return phone ? opts.perPhone ?? 0 : opts.global ?? 0; },
    async insert(row) { inserted.push(row); },
  };
  return { handler: createHandler(backend, undefined, () => Date.parse('2026-12-13T10:00:00Z')), inserted };
}
const valid = {
  customerName: 'Asha', customerPhone: '+91 98765 43210', productId: 'p1', productName: 'Visiting Card', templateName: 'Classic',
  quantity: '100', printOptions: [{ label: 'Paper', value: 'Matte' }], notes: 'Please use blue', previewUrl: '/preview/token-for-A-1234',
};
const post = (body: unknown, headers: Record<string, string> = {}) =>
  new Request('https://f/submit-enquiry', { method: 'POST', headers, body: typeof body === 'string' ? body : JSON.stringify(body) });

test('stores a valid enquiry with server-set id, status, channel and time', async () => {
  const { handler, inserted } = fake();
  const res = await handler(post({ ...valid, id: 'attacker', status: 'closed', created_at: '2001-01-01' }));
  assert.equal(res.status, 200);
  const out = await res.json();
  assert.equal(inserted.length, 1);
  assert.equal(inserted[0].id, out.id);
  assert.notEqual(inserted[0].id, 'attacker');
  assert.equal(inserted[0].status, 'new');
  assert.equal(inserted[0].channel, 'whatsapp');
  assert.equal(inserted[0].created_at, '2026-12-13T10:00:00.000Z');
  assert.equal(inserted[0].customer_phone, '+919876543210');
});

test('links the design only when project id and token both match', async () => {
  const a = fake(); await a.handler(post({ ...valid, projectId: PID, shareToken: TOKEN }));
  assert.equal(a.inserted[0].project_id, PID); assert.equal(a.inserted[0].share_token, TOKEN);
  const b = fake(); await b.handler(post({ ...valid, projectId: PID, shareToken: 'wrong-token-xyz' }));
  assert.equal(b.inserted[0].project_id, null); assert.equal(b.inserted[0].share_token, null);
});

test('rejects bad input without storing', async () => {
  const cases: Record<string, unknown>[] = [
    { ...valid, customerName: 'x'.repeat(81) }, { ...valid, customerPhone: '123' },
    { ...valid, customerPhone: 'abcdefghij' }, { ...valid, notes: 'n'.repeat(2001) }, { ...valid, previewUrl: 'javascript:alert(1)' },
    { ...valid, previewUrl: '//evil.example/x' }, { ...valid, printOptions: 'nope' }, { ...valid, printOptions: Array(21).fill({ label: 'a', value: 'b' }) },
    { ...valid, productName: 5 },
  ];
  for (const body of cases) {
    const { handler, inserted } = fake();
    assert.equal((await handler(post(body))).status, 400, JSON.stringify(body).slice(0, 80));
    assert.equal(inserted.length, 0);
  }
});

test('invalid JSON, arrays and oversized bodies are refused', async () => {
  const { handler, inserted } = fake();
  assert.equal((await handler(post('{nope'))).status, 400);
  assert.equal((await handler(post('[]'))).status, 400);
  assert.equal((await handler(post(JSON.stringify({ ...valid, notes: 'x'.repeat(30000) })))).status, 413);
  assert.equal(inserted.length, 0);
});

test('honeypot gets a fake success and stores nothing', async () => {
  const { handler, inserted } = fake();
  const res = await handler(post({ ...valid, website: 'http://spam.example' }));
  assert.equal(res.status, 200);
  assert.equal(inserted.length, 0);
});

test('throttles per phone and globally', async () => {
  const p = fake({ perPhone: MAX_PER_PHONE });
  assert.equal((await p.handler(post(valid))).status, 429); assert.equal(p.inserted.length, 0);
  const g = fake({ global: MAX_GLOBAL });
  assert.equal((await g.handler(post(valid))).status, 429); assert.equal(g.inserted.length, 0);
  const ok = fake({ perPhone: MAX_PER_PHONE - 1, global: MAX_GLOBAL - 1 });
  assert.equal((await ok.handler(post(valid))).status, 200);
});

test('origin allow-list, preflight and methods', async () => {
  const { handler } = fake();
  const bad = await handler(post(valid, { origin: 'https://evil.example' }));
  assert.equal(bad.status, 403); assert.equal(bad.headers.get('access-control-allow-origin'), null);
  const good = await handler(post(valid, { origin: 'https://shrishti-creation.vercel.app' }));
  assert.equal(good.status, 200); assert.equal(good.headers.get('access-control-allow-origin'), 'https://shrishti-creation.vercel.app');
  const pre = await handler(new Request('https://f/x', { method: 'OPTIONS', headers: { origin: 'https://shrishti-creation.vercel.app' } }));
  assert.equal(pre.status, 204);
  assert.equal((await handler(new Request('https://f/x', { method: 'GET' }))).status, 405);
});

test('backend failure returns a generic 500 with no detail', async () => {
  const backend: Backend = { async projectMatches() { return false; }, async countSince() { return 0; }, async insert() { throw new Error('secret db detail'); } };
  const res = await createHandler(backend)(post(valid));
  assert.equal(res.status, 500);
  assert.deepEqual(await res.json(), { error: 'server error' });
});

test('helpers', () => {
  assert.equal(cleanPhone('098-765 43210'), '09876543210');
  assert.equal(cleanPhone('12345'), null);
  assert.equal(cleanPreviewUrl(''), '');
  assert.equal(cleanPreviewUrl('/preview/abc'), '/preview/abc');
  assert.equal(cleanPreviewUrl('https://x.example/a'), 'https://x.example/a');
  assert.equal(cleanPreviewUrl('http://x.example'), null);
  assert.equal(cleanPreviewUrl('data:text/html,hi'), null);
});

test('acknowledgement result is reported and can never fail the enquiry', async () => {
  const mk = (ack: Backend['acknowledge']) => { const inserted: EnquiryRow[] = []; const b: Backend = { async projectMatches() { return false; }, async countSince() { return 0; }, async insert(r) { inserted.push(r); }, acknowledge: ack }; return { h: createHandler(b), inserted }; };
  const a = mk(async () => 'sent'); assert.equal((await (await a.h(post(valid))).json()).ack, 'sent');
  const b = mk(async () => { throw new Error('graph api down'); }); const rb = await b.h(post(valid));
  assert.equal(rb.status, 200); assert.equal((await rb.json()).ack, 'failed'); assert.equal(b.inserted.length, 1);
  const c = mk(undefined); assert.equal((await (await c.h(post(valid))).json()).ack, 'not-configured');
});

test('honeypot and throttled requests never trigger an acknowledgement', async () => {
  let sent = 0; const b: Backend = { async projectMatches() { return false; }, async countSince() { return 99; }, async insert() {}, async acknowledge() { sent++; return 'sent'; } };
  await createHandler(b)(post({ ...valid, website: 'bot' })); await createHandler(b)(post(valid));
  assert.equal(sent, 0);
});

test('name and phone are optional (the live form does not require them) but validated when given', async () => {
  const { handler, inserted } = fake();
  const res = await handler(post({ ...valid, customerName: '', customerPhone: '' }));
  assert.equal(res.status, 200);
  assert.equal(inserted[0].customer_name, ''); assert.equal(inserted[0].customer_phone, '');
  const none = fake(); assert.equal((await none.handler(post({ ...valid, customerName: undefined, customerPhone: undefined }))).status, 200);
  assert.equal((await fake().handler(post({ ...valid, customerPhone: '12' }))).status, 400);
});

test('no phone: no acknowledgement attempt and no per-phone throttle, global throttle still applies', async () => {
  let acked = 0; const rows: EnquiryRow[] = [];
  const b: Backend = { async projectMatches() { return false; }, async countSince(_s, phone) { return phone ? 99 : 0; }, async insert(r) { rows.push(r); }, async acknowledge() { acked++; return 'sent'; } };
  const res = await createHandler(b)(post({ ...valid, customerPhone: '' }));
  assert.equal(res.status, 200); assert.equal(acked, 0); assert.equal(rows.length, 1);
  const g: Backend = { async projectMatches() { return false; }, async countSince() { return MAX_GLOBAL; }, async insert() {} };
  assert.equal((await createHandler(g)(post({ ...valid, customerPhone: '' }))).status, 429);
});

test('optional user linking: sets user_id only when the backend resolves a signed-in user; anonymous and failures stay unlinked', async () => {
  const inserted: EnquiryRow[] = [];
  const make = (userFromAuth?: Backend['userFromAuth']) => createHandler({ async projectMatches() { return false; }, async countSince() { return 0; }, async insert(r) { inserted.push(r); }, userFromAuth }, undefined, () => Date.parse('2026-12-13T10:00:00Z'));
  const send = (h: ReturnType<typeof make>, auth?: string) => h(new Request('https://x', { method: 'POST', headers: { origin: 'https://shrishti-creation.vercel.app', ...(auth ? { authorization: auth } : {}) }, body: JSON.stringify(valid) }));
  assert.equal((await send(make(async (a) => (a === 'Bearer good' ? 'user-1' : null)), 'Bearer good')).status, 200);
  assert.equal(inserted.at(-1)!.user_id, 'user-1');
  await send(make(async () => null), 'Bearer bad'); assert.equal(inserted.at(-1)!.user_id, undefined);
  await send(make(async () => { throw new Error('auth down'); }), 'Bearer good'); assert.equal(inserted.at(-1)!.user_id, undefined);
  await send(make(), 'Bearer good'); assert.equal(inserted.at(-1)!.user_id, undefined);
});

test('an enquiry with no product at all is refused', () => {
  const r = parseEnquiry({ ...valid, productName: '' });
  assert.equal(r.ok, false);
});

test('the product photo link and details are stored with the enquiry; unsafe photo links are refused', async () => {
  const { handler, inserted } = fake();
  const res = await handler(post({ ...valid, productImage: 'https://shrishti-creation.vercel.app/img/card.jpg', productDetails: 'Visiting cards | From Rs 300' }));
  assert.equal(res.status, 200);
  assert.equal(inserted[0].product_image, 'https://shrishti-creation.vercel.app/img/card.jpg');
  assert.equal(inserted[0].product_details, 'Visiting cards | From Rs 300');
  for (const bad of [{ productImage: 'javascript:alert(1)' }, { productImage: 'data:image/png;base64,AAAA' }, { productDetails: 'x'.repeat(601) }]) {
    const r = await handler(post({ ...valid, ...bad }));
    assert.equal(r.status, 400);
  }
  assert.equal(inserted.length, 1);
  const plain = fake();
  await plain.handler(post(valid));
  assert.equal(plain.inserted[0].product_image, '');
});

test('keeps an uploaded design picture only when its path is exactly what upload-design hands out', async () => {
  const good = 'enquiry/3f2b8c1a-0d4e-4b7a-9c11-5e6f7a8b9c0d.png';
  const { handler, inserted } = fake();
  assert.equal((await handler(post({ ...valid, designFile: good }))).status, 200);
  assert.equal(inserted[0].design_file, good);
  const plain = fake();
  await plain.handler(post(valid));
  assert.equal('design_file' in plain.inserted[0], false);
  for (const bad of ['../secret.png', 'enquiry/x.png', 'other/3f2b8c1a-0d4e-4b7a-9c11-5e6f7a8b9c0d.png', 'enquiry/3f2b8c1a-0d4e-4b7a-9c11-5e6f7a8b9c0d.svg', 'https://evil.test/a.png', 42]) {
    const res = await fake().handler(post({ ...valid, designFile: bad }));
    assert.equal(res.status, 400, String(bad));
  }
});
