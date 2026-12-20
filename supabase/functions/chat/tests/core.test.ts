import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHandler, hashToken, historyToMessages, searchWords, priceLabel, MAX_USER_MESSAGES_PER_MINUTE, type Llm, type LlmResponse, type ServiceRow, type SessionRow, type Settings, type Store, type MessageRow, type EnquiryInsert } from '../core.ts';

const ORIGIN = 'https://shrishti-creation.vercel.app';
const svc = (id: string, title: string, price: number | null, extra: Partial<ServiceRow> = {}): ServiceRow => ({ id, category_id: 'print', title, description: `${title} printed on quality paper`, image: `/img/${id}.png`, price_from: price, price_is_fixed: true, price_note: '', delivery_note: '', status: 'active', ...extra });

function fakeStore(settings: Partial<Settings> = {}) {
  const services = [svc('visiting-card', 'Visiting Card', 300), svc('wedding-card', 'Wedding Card', null), svc('flex-banner', 'Flex Banner', 500), svc('old', 'Old Item', 100, { status: 'inactive' })];
  const sessions = new Map<string, SessionRow & { token_hash: string; ip_hash: string; created_at: string }>();
  const msgs: (MessageRow & { session_id: string })[] = [];
  const carts = new Map<string, Map<string, number>>();
  const enquiries: (EnquiryInsert & { id: string; created_at: string })[] = [];
  const orders: { id: string; phone: string; total: number; lines: unknown[]; secretHash: string; created_at: string }[] = [];
  const events: { type: string }[] = [];
  const usage = new Map<string, { input_tokens: number; output_tokens: number }>();
  let clock = 0;
  const ts = () => new Date(Date.UTC(2026, 11, 20, 10, 0, 0) + (clock++) * 10).toISOString();
  const st: Store = {
    async getSettings() { return { enabled: true, model: 'claude-haiku-5-5', business_instructions: '', max_messages_per_session: 60, daily_token_limit: 1_000_000, ...settings }; },
    async knowledge() { return []; },
    async categories() { return [{ id: 'print', name: 'Printing' }]; },
    async findSession(h) { return [...sessions.values()].find((s) => s.token_hash === h) ?? null; },
    async createSession(h, ip, lang) { const id = `s${sessions.size + 1}`; const row = { id, token_hash: h, ip_hash: ip, created_at: ts(), status: 'ai' as const, lang, customer_name: '', customer_phone: '', enquiry_id: null, order_id: null, message_count: 0 }; sessions.set(id, row); return row; },
    async countSessionsByIp(ip) { return [...sessions.values()].filter((s) => s.ip_hash === ip).length; },
    async updateSession(id, patch) { Object.assign(sessions.get(id)!, patch); },
    async addMessage(session_id, role, content, data) { const m = { id: `m${msgs.length + 1}`, session_id, role, content, data, created_at: ts() }; msgs.push(m); return m; },
    async messages(id, limit, after) { return msgs.filter((m) => m.session_id === id && (!after || m.created_at > after)).slice(-limit); },
    async countUserMessagesSince(id) { return msgs.filter((m) => m.session_id === id && m.role === 'user').length; },
    async searchServices(words) { return services.filter((s) => s.status === 'active' && (words.length === 0 || words.some((w) => s.title.toLowerCase().includes(w) || s.description.toLowerCase().includes(w)))); },
    async getServices(ids) { return services.filter((s) => ids.includes(s.id)); },
    async cart(id) { return [...(carts.get(id) ?? new Map()).entries()].map(([service_id, quantity]) => ({ service_id, quantity })); },
    async setCartItem(id, sid, q) { if (!carts.has(id)) carts.set(id, new Map()); carts.get(id)!.set(sid, q); },
    async removeCartItem(id, sid) { carts.get(id)?.delete(sid); },
    async clearCart(id) { carts.delete(id); },
    async countChatOrdersSince(phone) { return orders.filter((o) => o.phone === phone).length; },
    async createOrder(i) { const id = `o${orders.length + 1}`; orders.push({ id, phone: i.phone, total: i.totalRupees, lines: i.lines, secretHash: i.secretHash, created_at: ts() }); return id; },
    async countEnquiriesSince(phone) { return enquiries.filter((e) => e.customer_phone === phone).length; },
    async insertEnquiry(row) { const id = `e${enquiries.length + 1}`; enquiries.push({ ...row, id, created_at: ts() }); return id; },
    async appendEnquiryNotes(id, t) { const e = enquiries.find((x) => x.id === id)!; e.notes += t; },
    async usageOn(day) { return usage.get(day) ?? { input_tokens: 0, output_tokens: 0 }; },
    async addUsage(day, a, b) { const u = usage.get(day) ?? { input_tokens: 0, output_tokens: 0 }; usage.set(day, { input_tokens: u.input_tokens + a, output_tokens: u.output_tokens + b }); },
    async logEvent(_s, type) { events.push({ type }); },
  };
  return { st, sessions, msgs, carts, enquiries, orders, events, usage };
}

/** A scripted model: each call returns the next scripted response; records the requests it got. */
function fakeLlm(script: LlmResponse[]) {
  const calls: Record<string, unknown>[] = [];
  const llm: Llm = { async create(p) { calls.push(structuredClone(p)); const r = script.shift(); if (!r) throw new Error('script exhausted'); return r; } };
  return { llm, calls };
}
const say = (text: string): LlmResponse => ({ content: [{ type: 'text', text }], stop_reason: 'end_turn', usage: { input_tokens: 100, output_tokens: 20 } });
const use = (name: string, input: unknown, id = `t_${name}`): LlmResponse => ({ content: [{ type: 'tool_use', id, name, input }], stop_reason: 'tool_use', usage: { input_tokens: 100, output_tokens: 10 } });

const post = (body: unknown, origin = ORIGIN) => new Request('https://x/functions/v1/chat', { method: 'POST', headers: { origin, 'content-type': 'application/json' }, body: JSON.stringify(body) });
let n = 0;
const newToken = () => (n++).toString(16).padStart(64, 'a');

test('rejects other origins and bad bodies', async () => {
  const f = fakeStore(); const h = createHandler({ store: f.st, llm: fakeLlm([]).llm, allowedOrigins: [ORIGIN] });
  assert.equal((await h(post({ action: 'send', message: 'hi' }, 'https://evil.example'))).status, 403);
  assert.equal((await h(new Request('https://x', { method: 'POST', headers: { origin: ORIGIN }, body: 'not json' }))).status, 400);
  assert.equal((await h(post({ action: 'send', message: 'x'.repeat(9000) }))).status, 413);
});

test('status tells the site whether to show the chat button', async () => {
  const on = await (await createHandler({ store: fakeStore().st, llm: fakeLlm([]).llm, allowedOrigins: [ORIGIN] })(post({ action: 'status' }))).json();
  const off = await (await createHandler({ store: fakeStore({ enabled: false }).st, llm: fakeLlm([]).llm, allowedOrigins: [ORIGIN] })(post({ action: 'status' }))).json();
  const noKey = await (await createHandler({ store: fakeStore().st, llm: null, allowedOrigins: [ORIGIN] })(post({ action: 'status' }))).json();
  assert.deepEqual([on.enabled, off.enabled, noKey.enabled], [true, false, false]);
});

test('offline when disabled: no model call, no session', async () => {
  const f = fakeStore({ enabled: false }); const m = fakeLlm([]);
  const r = await (await createHandler({ store: f.st, llm: m.llm, allowedOrigins: [ORIGIN] })(post({ action: 'send', message: 'hello' }))).json();
  assert.equal(r.offline, true); assert.equal(m.calls.length, 0); assert.equal(f.sessions.size, 0);
});

test('search turn: cards come from the database, token is issued and only its hash stored', async () => {
  const f = fakeStore(); const m = fakeLlm([use('search_products', { query: 'visiting card' }), say('Here are visiting cards.')]);
  const h = createHandler({ store: f.st, llm: m.llm, allowedOrigins: [ORIGIN], newToken });
  const r = await (await h(post({ action: 'send', message: 'I need visiting cards', lang: 'en' }))).json();
  assert.match(r.token, /^[a-f0-9]{64}$/);
  const s = [...f.sessions.values()][0];
  assert.equal(s.token_hash, await hashToken(r.token)); assert.notEqual(s.token_hash, r.token);
  const reply = r.messages.at(-1);
  assert.equal(reply.role, 'assistant'); assert.equal(reply.cards[0].id, 'visiting-card'); assert.equal(reply.cards[0].price, 'Rs 300');
  // The tool result the model saw was built from the database.
  const toolMsg = (m.calls[1].messages as { role: string; content: unknown }[]).at(-1)!;
  assert.match(JSON.stringify(toolMsg.content), /Visiting Card/);
  // System prompt is cached and forbids invented prices.
  const sys = m.calls[0].system as { text: string; cache_control?: unknown }[];
  assert.ok(sys[0].cache_control); assert.match(sys[0].text, /Never invent/);
  assert.equal(m.calls[0].model, 'claude-haiku-5-5');
  assert.deepEqual(f.usage.get('2026-12-20') ?? [...f.usage.values()][0], { input_tokens: 200, output_tokens: 30 });
});

test('inactive products are never shown or added; quantity is clamped by validation', async () => {
  const f = fakeStore(); const m = fakeLlm([use('add_to_cart', { service_id: 'old', quantity: 2 }), use('add_to_cart', { service_id: 'visiting-card', quantity: 5000 }), use('add_to_cart', { service_id: 'visiting-card', quantity: 2 }), say('Added.')]);
  const h = createHandler({ store: f.st, llm: m.llm, allowedOrigins: [ORIGIN], newToken });
  const r = await (await h(post({ action: 'send', message: 'add' }))).json();
  assert.deepEqual(r.cart.lines.map((l: { serviceId: string; quantity: number }) => [l.serviceId, l.quantity]), [['visiting-card', 2]]);
  const results = (m.calls[3].messages as { content: { is_error?: boolean }[] }[]).filter((x) => Array.isArray(x.content) && (x.content[0] as { type?: string })?.type === 'tool_result');
  assert.equal(results[0].content[0].is_error, true); assert.equal(results[1].content[0].is_error, true);
});

test('checkout prices from the database, ignores model-supplied prices, never marks paid, once per chat', async () => {
  const f = fakeStore();
  const m = fakeLlm([use('add_to_cart', { service_id: 'visiting-card', quantity: 2, price: 1 }), use('create_checkout', { customer_name: 'Asha', customer_phone: '98765 43210', total: 1 }), say('Please pay with the button.'), use('create_checkout', { customer_name: 'Asha', customer_phone: '9876543210' }), say('Already created.')]);
  const h = createHandler({ store: f.st, llm: m.llm, allowedOrigins: [ORIGIN], newToken });
  const r = await (await h(post({ action: 'send', message: 'buy 2 visiting cards, Asha 9876543210' }))).json();
  assert.equal(f.orders.length, 1); assert.equal(f.orders[0].total, 600);
  const link = r.messages.at(-1).payLink as string;
  assert.match(link, /^\/pay\/[a-f0-9]{64}$/);
  assert.equal(f.orders[0].secretHash, await hashToken(link.slice(5)));
  assert.equal(r.cart.lines.length, 0);
  const r2 = await (await h(post({ action: 'send', message: 'buy again', token: r.token }))).json();
  assert.equal(f.orders.length, 1); assert.equal(r2.messages.at(-1).payLink, null);
});

test('checkout refuses unpriced items and asks for an enquiry instead', async () => {
  const f = fakeStore(); const m = fakeLlm([use('add_to_cart', { service_id: 'wedding-card', quantity: 100 }), use('create_checkout', { customer_name: 'Ravi', customer_phone: '9876543210' }), say('Let me send an enquiry.')]);
  const h = createHandler({ store: f.st, llm: m.llm, allowedOrigins: [ORIGIN], newToken });
  await h(post({ action: 'send', message: 'wedding cards' }));
  assert.equal(f.orders.length, 0);
  assert.match(JSON.stringify(m.calls[2].messages), /not-for-sale/);
});

test('enquiry needs a valid phone, attaches the cart, and is updated (not duplicated) on a second call', async () => {
  const f = fakeStore();
  const m = fakeLlm([use('add_to_cart', { service_id: 'wedding-card', quantity: 200 }), use('create_enquiry', { customer_name: 'Ravi', customer_phone: '123', details: 'x' }), use('create_enquiry', { customer_name: 'Ravi', customer_phone: '9876543210', details: 'Hindi text, by 5 Jan' }), say('Sent.'), use('create_enquiry', { customer_name: 'Ravi', customer_phone: '9876543210', details: 'Gold foil please' }), say('Updated.')]);
  const h = createHandler({ store: f.st, llm: m.llm, allowedOrigins: [ORIGIN], newToken });
  const r = await (await h(post({ action: 'send', message: 'wedding cards' }))).json();
  assert.equal(f.enquiries.length, 1);
  const e = f.enquiries[0];
  assert.equal(e.channel, 'chat'); assert.equal(e.status, 'new'); assert.equal(e.customer_phone, '9876543210'); assert.match(e.notes, /Wedding Card x 200/); assert.equal(e.quantity, '200');
  assert.equal(r.messages.at(-1).enquiry, true);
  await h(post({ action: 'send', message: 'also gold foil', token: r.token }));
  assert.equal(f.enquiries.length, 1); assert.match(f.enquiries[0].notes, /Gold foil/);
});

test('a chat token reaches only its own chat; unknown tokens get no data', async () => {
  const f = fakeStore(); const m = fakeLlm([say('Hi A'), say('Hi B')]);
  const h = createHandler({ store: f.st, llm: m.llm, allowedOrigins: [ORIGIN], newToken });
  const a = await (await h(post({ action: 'send', message: 'I am A' }))).json();
  const b = await (await h(post({ action: 'send', message: 'I am B' }))).json();
  const ha = await (await h(post({ action: 'history', token: a.token }))).json();
  assert.deepEqual(ha.messages.map((x: { content: string }) => x.content), ['I am A', 'Hi A']);
  assert.notEqual(a.token, b.token);
  assert.equal((await h(post({ action: 'history', token: 'f'.repeat(64) }))).status, 404);
  assert.equal((await h(post({ action: 'history', token: 'abc' }))).status, 404);
});

test('handoff: after request_human_support the model is not called again and owner replies show in history', async () => {
  const f = fakeStore(); const m = fakeLlm([use('request_human_support', { reason: 'complaint' }), say('Passing you to the studio.')]);
  const h = createHandler({ store: f.st, llm: m.llm, allowedOrigins: [ORIGIN], newToken });
  const r = await (await h(post({ action: 'send', message: 'I want a person' }))).json();
  assert.equal(r.status, 'human'); assert.equal(r.messages.at(-1).handoff, true);
  const r2 = await (await h(post({ action: 'send', message: 'hello?', token: r.token }))).json();
  assert.equal(m.calls.length, 2); assert.ok(r2.notice);
  const sid = [...f.sessions.values()][0].id;
  await f.st.addMessage(sid, 'owner', 'Namaste, this is the studio.', {});
  const hist = await (await h(post({ action: 'history', token: r.token }))).json();
  assert.equal(hist.messages.at(-1).role, 'owner');
});

test('limits: per-minute throttle, per-chat cap, daily token ceiling, model failure', async () => {
  const f = fakeStore({ max_messages_per_session: 5 });
  const m = fakeLlm(Array.from({ length: 20 }, () => say('ok')));
  const h = createHandler({ store: f.st, llm: m.llm, allowedOrigins: [ORIGIN], newToken });
  const first = await (await h(post({ action: 'send', message: '1' }))).json();
  let last: Response | null = null;
  for (let i = 0; i < MAX_USER_MESSAGES_PER_MINUTE + 2; i++) last = await h(post({ action: 'send', message: 'more', token: first.token }));
  const body = await last!.json();
  assert.ok(last!.status === 429 || body.messages?.[0]?.id === 'limit');

  const g = fakeStore({ daily_token_limit: 10_000 }); const m2 = fakeLlm([]);
  await g.st.addUsage(new Date().toISOString().slice(0, 10), 10_000, 0);
  const r = await (await createHandler({ store: g.st, llm: m2.llm, allowedOrigins: [ORIGIN], newToken })(post({ action: 'send', message: 'hi' }))).json();
  assert.equal(m2.calls.length, 0); assert.equal(r.messages.at(-1).handoff, true);

  const k = fakeStore(); const broken: Llm = { async create() { throw new Error('overloaded'); } };
  const r3 = await (await createHandler({ store: k.st, llm: broken, allowedOrigins: [ORIGIN], newToken })(post({ action: 'send', message: 'hi' }))).json();
  assert.equal(r3.messages.at(-1).role, 'assistant'); assert.ok(k.events.some((e) => e.type === 'model_error'));
});

test('refusal stop reason gives a polite reply', async () => {
  const f = fakeStore(); const m = fakeLlm([{ content: [], stop_reason: 'refusal', usage: { input_tokens: 5, output_tokens: 0 } }]);
  const r = await (await createHandler({ store: f.st, llm: m.llm, allowedOrigins: [ORIGIN], newToken })(post({ action: 'send', message: 'x', lang: 'hi' }))).json();
  assert.match(r.messages.at(-1).content, /स्टूडियो/);
});

test('chat buttons: cart add/remove and the checkout form go through the same server checks', async () => {
  const f = fakeStore(); const m = fakeLlm([say('Hi')]);
  const h = createHandler({ store: f.st, llm: m.llm, allowedOrigins: [ORIGIN], newToken });
  const s = await (await h(post({ action: 'send', message: 'hi' }))).json();
  const c = await (await h(post({ action: 'cart', token: s.token, op: 'add', serviceId: 'flex-banner', quantity: 2 }))).json();
  assert.equal(c.cart.onlineTotal, 1000); assert.equal(c.cart.allBuyOnline, true);
  assert.equal((await h(post({ action: 'checkout', token: s.token, name: 'A', phone: '9876543210' }))).status, 400);
  const ok = await (await h(post({ action: 'checkout', token: s.token, name: 'Asha', phone: '9876543210' }))).json();
  assert.match(ok.messages[0].payLink, /^\/pay\//); assert.equal(f.orders[0].total, 1000);
  const hp = await h(post({ action: 'enquiry', token: s.token, name: 'Bot', phone: '9876543210', details: 'x', website: 'spam' }));
  assert.equal(hp.status, 200); assert.equal(f.enquiries.length, 0);
});

test('helpers', () => {
  assert.deepEqual(searchWords('Visiting-card, %_ 1000 पीस!'), ['visiting', 'card', '1000', 'पीस']);
  assert.equal(priceLabel(svc('a', 'A', null)), 'Price on request');
  assert.equal(priceLabel(svc('a', 'A', 1500, { price_is_fixed: false })), 'From Rs 1,500');
  const hist = historyToMessages([
    { id: '1', role: 'assistant', content: 'welcome', data: {}, created_at: '' },
    { id: '2', role: 'user', content: 'hi', data: {}, created_at: '' },
    { id: '3', role: 'assistant', content: 'see', data: { cards: [{ id: 'x', title: 'X', price: 'Rs 1' }] }, created_at: '' },
    { id: '4', role: 'owner', content: 'hello from owner', data: {}, created_at: '' },
  ]);
  assert.equal(hist[0].role, 'user'); assert.match(hist[1].content, /x \(X, Rs 1\)/); assert.match(hist[2].content, /studio team/);
});
