// Run with:  node --experimental-strip-types --test supabase/functions/canva/tests/core.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHandler, parseTokenKey, encrypt, decrypt, pkceChallenge, sha256Hex, parseAllowedOrigins, REFRESH_MARGIN_MS, type Connection, type DesignRow, type Deps, type Store } from '../core.ts';

const KEY = Buffer.alloc(32, 7).toString('base64');
const CONFIG = { clientId: 'cid', clientSecret: 'secret-xyz', redirectUri: 'https://shrishti-creation.vercel.app/canva/callback', tokenKey: KEY };
const A = 'user-a', B = 'user-b', ADMIN = 'admin-1';
let clock = Date.parse('2026-12-14T10:00:00Z');

function memoryStore() {
  const states = new Map<string, { user_id: string; code_verifier_enc: string; expires_at: string }>();
  const conns = new Map<string, Connection>();
  const designs = new Map<string, DesignRow>();
  const store: Store = {
    async saveState(r) { states.set(r.state_hash, r); },
    async takeState(h) { const s = states.get(h) ?? null; states.delete(h); return s; },
    async getConnection(u) { return conns.get(u) ?? null; },
    async upsertConnection(r) { conns.set(r.user_id, r); },
    async deleteConnection(u) { conns.delete(u); },
    async upsertDesign(r) { designs.set(`${r.user_id}:${r.canva_design_id}`, r); },
    async listDesigns(u) { return [...designs.values()].filter((d) => d.user_id === u); },
    async getDesign(u, id) { return designs.get(`${u}:${id}`) ?? null; },
    async isAdmin(u) { return u === ADMIN; },
    async counts() { return { connections: conns.size, designs: designs.size }; },
  };
  return { store, states, conns, designs };
}

type Call = { url: string; method: string; headers: Record<string, string>; body: string };
function setup(opts: { configured?: boolean; routes?: Record<string, (c: Call) => Response> } = {}) {
  const mem = memoryStore();
  const calls: Call[] = [];
  const fetchFake = (async (url: string, init: RequestInit = {}) => {
    const call = { url, method: init.method ?? 'GET', headers: (init.headers ?? {}) as Record<string, string>, body: String(init.body ?? '') };
    calls.push(call);
    const key = `${call.method} ${new URL(url).pathname.replace('/rest/v1', '')}`;
    const route = opts.routes?.[key];
    if (!route) return new Response('{}', { status: 404 });
    return route(call);
  }) as unknown as typeof fetch;
  const deps: Deps = {
    config: opts.configured === false ? null : CONFIG, store: mem.store, fetch: fetchFake, now: () => clock,
    allowedOrigins: parseAllowedOrigins(''),
    async userId(auth) { return auth === 'Bearer ta' ? A : auth === 'Bearer tb' ? B : auth === 'Bearer tadmin' ? ADMIN : null; },
  };
  const handler = createHandler(deps);
  const post = async (body: unknown, token = 'ta', origin = 'https://shrishti-creation.vercel.app') => {
    const res = await handler(new Request('https://x/functions/v1/canva', { method: 'POST', headers: { origin, ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify(body) }));
    return { status: res.status, json: (await res.json()) as Record<string, any> };
  };
  return { post, calls, ...mem, handler };
}
const ok = (v: unknown) => new Response(JSON.stringify(v), { status: 200 });
const tokenRoutes = {
  'POST /oauth/token': (c: Call) => c.body.includes('refresh_token') && c.body.includes('grant_type=refresh_token') ? ok({ access_token: 'AT2', refresh_token: 'RT2', expires_in: 14400, scope: 'a b' }) : ok({ access_token: 'AT1', refresh_token: 'RT1', expires_in: 14400, scope: 'profile:read design:meta:read' }),
  'GET /users/me/profile': () => ok({ profile: { display_name: 'Asha' } }),
  'GET /users/me': () => ok({ team_user: { user_id: 'cu1' } }),
};

async function connect(t: ReturnType<typeof setup>) {
  const start = await t.post({ action: 'start' });
  const url = new URL(start.json.authorizeUrl);
  const state = url.searchParams.get('state')!;
  const cb = await t.post({ action: 'callback', code: 'CODE1', state });
  return { start, url, state, cb };
}

test('crypto: encrypt/decrypt round trip, wrong key fails, PKCE challenge matches RFC 7636 example', async () => {
  const c = await encrypt('refresh-token', KEY);
  assert.notEqual(c, 'refresh-token');
  assert.equal(await decrypt(c, KEY), 'refresh-token');
  await assert.rejects(decrypt(c, Buffer.alloc(32, 9).toString('base64')));
  assert.equal(await pkceChallenge('dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk'), 'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM');
  assert.equal(await sha256Hex('a'), 'ca978112ca1bbdcafac231b39a23dc4da786eff8147c4e72b9807785afee48bb');
});

test('requests without a valid user are refused; bad origin refused; GET refused', async () => {
  const t = setup();
  assert.equal((await t.post({ action: 'status' }, '')).status, 401);
  assert.equal((await t.post({ action: 'status' }, 'nope')).status, 401);
  assert.equal((await t.post({ action: 'status' }, 'ta', 'https://evil.example')).status, 403);
  const get = await t.handler(new Request('https://x', { method: 'GET', headers: { authorization: 'Bearer ta' } }));
  assert.equal(get.status, 405);
});

test('not configured: status says so, every other action is a clear 503, nothing is simulated', async () => {
  const t = setup({ configured: false });
  assert.deepEqual((await t.post({ action: 'status' })).json, { configured: false, connected: false });
  const r = await t.post({ action: 'list-designs' });
  assert.equal(r.status, 503); assert.equal(r.json.code, 'not-configured');
  assert.equal((await t.post({ action: 'start' })).status, 503);
  assert.equal(t.calls.length, 0);
});

test('start builds a PKCE authorize URL with exact redirect, minimal scopes, and stores only a hashed state + encrypted verifier', async () => {
  const t = setup({ routes: tokenRoutes });
  const start = await t.post({ action: 'start' });
  const url = new URL(start.json.authorizeUrl); const state = url.searchParams.get('state')!;
  assert.equal(url.origin + url.pathname, 'https://www.canva.com/api/oauth/authorize');
  assert.equal(url.searchParams.get('client_id'), 'cid');
  assert.equal(url.searchParams.get('redirect_uri'), CONFIG.redirectUri);
  assert.equal(url.searchParams.get('response_type'), 'code');
  assert.ok((url.searchParams.get('code_challenge') ?? '').length >= 43);
  assert.equal(url.searchParams.get('scope'), 'profile:read design:meta:read design:content:read design:content:write');
  assert.ok(!t.states.has(state), 'raw state must not be stored');
  assert.ok(t.states.has(await sha256Hex(state)));
});

test('callback: exchanges code with the stored verifier, stores ENCRYPTED tokens, never returns tokens', async () => {
  const t = setup({ routes: tokenRoutes });
  const { cb } = await connect(t);
  assert.equal(cb.status, 200); assert.equal(cb.json.connected, true); assert.equal(cb.json.displayName, 'Asha');
  assert.ok(!JSON.stringify(cb.json).includes('AT1') && !JSON.stringify(cb.json).includes('RT1'));
  const stored = t.conns.get(A)!;
  assert.notEqual(stored.access_token_enc, 'AT1');
  assert.equal(await decrypt(stored.access_token_enc, KEY), 'AT1');
  assert.equal(await decrypt(stored.refresh_token_enc, KEY), 'RT1');
  const exchange = t.calls.find((c) => c.url.endsWith('/oauth/token'))!;
  assert.equal(exchange.headers.Authorization, `Basic ${Buffer.from('cid:secret-xyz').toString('base64')}`);
  assert.match(exchange.body, /grant_type=authorization_code/);
  assert.match(exchange.body, /code_verifier=[A-Za-z0-9_-]{40,}/);
  assert.match(exchange.body, /redirect_uri=https%3A%2F%2Fshrishti-creation\.vercel\.app%2Fcanva%2Fcallback/);
});

test('callback: state is single use, bound to the user, and expires', async () => {
  const t = setup({ routes: tokenRoutes });
  const s1 = new URL((await t.post({ action: 'start' })).json.authorizeUrl).searchParams.get('state')!;
  assert.equal((await t.post({ action: 'callback', code: 'c', state: s1 }, 'tb')).json.code, 'bad-state'); // other user: consumed and refused
  assert.equal((await t.post({ action: 'callback', code: 'c', state: s1 })).json.code, 'bad-state');      // already consumed
  assert.equal((await t.post({ action: 'callback', code: 'c', state: 'forged' })).json.code, 'bad-state');
  const s2 = new URL((await t.post({ action: 'start' })).json.authorizeUrl).searchParams.get('state')!;
  clock += 11 * 60 * 1000;
  assert.equal((await t.post({ action: 'callback', code: 'c', state: s2 })).json.code, 'bad-state');
  assert.equal(t.conns.size, 0);
  clock -= 11 * 60 * 1000;
});

test('callback: Canva rejecting the code gives reconnect-required and stores nothing', async () => {
  const t = setup({ routes: { 'POST /oauth/token': () => new Response('{}', { status: 400 }) } });
  const state = new URL((await t.post({ action: 'start' })).json.authorizeUrl).searchParams.get('state')!;
  const r = await t.post({ action: 'callback', code: 'bad', state });
  assert.equal(r.status, 401); assert.equal(r.json.code, 'reconnect-required'); assert.equal(t.conns.size, 0);
});

test('create-design: calls Canva with the right body, stores the design, returns edit url; validates the size', async () => {
  const t = setup({ routes: { ...tokenRoutes, 'POST /designs': (c) => ok({ design: { id: 'DAF1', title: JSON.parse(c.body).title, urls: { edit_url: 'https://www.canva.com/design/DAF1/edit', view_url: 'https://www.canva.com/design/DAF1/view' } } }) } });
  await connect(t);
  const r = await t.post({ action: 'create-design', title: 'Wedding', serviceId: 'wedding-invitations-1', spec: { kind: 'custom', width: 1050, height: 1500 } });
  assert.equal(r.status, 200); assert.equal(r.json.design.editUrl, 'https://www.canva.com/design/DAF1/edit');
  const call = t.calls.find((c) => c.method === 'POST' && c.url.endsWith('/designs'))!;
  assert.equal(call.headers.Authorization, 'Bearer AT1');
  assert.deepEqual(JSON.parse(call.body), { design_type: { type: 'custom', width: 1050, height: 1500 }, title: 'Wedding' });
  assert.equal(t.designs.get(`${A}:DAF1`)!.service_id, 'wedding-invitations-1');
  assert.equal((await t.post({ action: 'create-design', spec: { kind: 'custom', width: 10, height: 99999 } })).status, 400);
  assert.equal((await t.post({ action: 'create-design', spec: null })).status, 400);
});

test('create-design without a connection says to reconnect (no fake success)', async () => {
  const t = setup({ routes: tokenRoutes });
  const r = await t.post({ action: 'create-design', spec: { kind: 'preset', name: 'doc' } });
  assert.equal(r.status, 401); assert.equal(r.json.code, 'reconnect-required');
});

test('expired access token is refreshed, the rotated refresh token is stored encrypted, then the call proceeds', async () => {
  const t = setup({ routes: { ...tokenRoutes, 'GET /designs': () => ok({ items: [{ id: 'D9', title: 'Poster', urls: { edit_url: 'https://www.canva.com/design/D9/edit' } }] }) } });
  await connect(t);
  clock += 4 * 3600 * 1000 - REFRESH_MARGIN_MS + 1000; // inside the margin
  const r = await t.post({ action: 'list-designs' });
  assert.equal(r.status, 200); assert.equal(r.json.designs[0].canvaDesignId, 'D9'); assert.equal(r.json.designs[0].saved, false);
  const refreshCall = t.calls.filter((c) => c.url.endsWith('/oauth/token')).pop()!;
  assert.match(refreshCall.body, /grant_type=refresh_token/); assert.match(refreshCall.body, /refresh_token=RT1/);
  assert.equal(await decrypt(t.conns.get(A)!.refresh_token_enc, KEY), 'RT2');
  assert.equal(t.calls.filter((c) => c.url.includes('/designs?')).pop()!.headers.Authorization, 'Bearer AT2');
});

test('failed refresh asks the user to reconnect; Canva errors map to clear codes (403, 429, 500, network)', async () => {
  const mk = (status: number | 'net') => setup({ routes: { ...tokenRoutes, 'GET /designs': () => { if (status === 'net') throw new Error('net'); return new Response('{}', { status }); } } });
  for (const [status, code] of [[403, 'not-permitted'], [429, 'rate-limited'], [500, 'canva-unavailable'], [401, 'reconnect-required']] as const) {
    const t = mk(status); await connect(t);
    const r = await t.post({ action: 'list-designs' });
    assert.equal(r.json.code, code, `status ${status}`);
  }
  const net = mk('net'); await connect(net);
  assert.equal((await net.post({ action: 'list-designs' })).json.code, 'canva-unavailable');
  const t = setup({ routes: { ...tokenRoutes } }); await connect(t);
  clock += 5 * 3600 * 1000;
  t.calls.length = 0;
  const bad = setup({ routes: { 'POST /oauth/token': (c) => (c.body.includes('refresh_token') ? new Response('{}', { status: 400 }) : tokenRoutes['POST /oauth/token'](c)), 'GET /users/me/profile': tokenRoutes['GET /users/me/profile'], 'GET /users/me': tokenRoutes['GET /users/me'] } });
  await connect(bad); clock += 5 * 3600 * 1000;
  assert.equal((await bad.post({ action: 'list-designs' })).json.code, 'reconnect-required');
  clock -= 10 * 3600 * 1000;
});

test('one customer can never use or see another customers connection or saved designs', async () => {
  const t = setup({ routes: { ...tokenRoutes, 'GET /designs': () => ok({ items: [] }) } });
  await connect(t);
  assert.equal((await t.post({ action: 'status' }, 'tb')).json.connected, false);
  assert.equal((await t.post({ action: 'list-designs' }, 'tb')).status, 401);
});

test('disconnect revokes at Canva (best effort), deletes our copy, status becomes disconnected', async () => {
  const t = setup({ routes: { ...tokenRoutes, 'POST /oauth/revoke': () => ok({}) } });
  await connect(t);
  assert.equal((await t.post({ action: 'disconnect' })).json.connected, false);
  assert.equal(t.conns.size, 0);
  assert.ok(t.calls.some((c) => c.url.endsWith('/oauth/revoke') && c.body.includes('token=RT1')));
  assert.equal((await t.post({ action: 'status' })).json.connected, false);
});

test('export: validates format, starts a job, polls status and only returns https urls', async () => {
  const t = setup({ routes: { ...tokenRoutes, 'POST /exports': (c) => ok({ job: { id: 'JOB1', status: 'in_progress', echo: JSON.parse(c.body) } }), 'GET /exports/JOB1': () => ok({ job: { status: 'success', urls: ['https://export.canva.com/x.pdf', 'javascript:alert(1)'] } }) } });
  await connect(t);
  assert.equal((await t.post({ action: 'export-start', canvaDesignId: 'DAF1', format: 'exe' })).status, 400);
  const s = await t.post({ action: 'export-start', canvaDesignId: 'DAF1', format: 'pdf' });
  assert.equal(s.json.jobId, 'JOB1');
  assert.deepEqual(JSON.parse(t.calls.find((c) => c.url.endsWith('/exports') && c.method === 'POST')!.body), { design_id: 'DAF1', format: { type: 'pdf' } });
  const p = await t.post({ action: 'export-status', jobId: 'JOB1' });
  assert.equal(p.json.status, 'success'); assert.deepEqual(p.json.urls, ['https://export.canva.com/x.pdf']);
});

test('admin-status is for studio users only and never exposes secrets', async () => {
  const t = setup({ routes: tokenRoutes });
  assert.equal((await t.post({ action: 'admin-status' }, 'ta')).status, 403);
  const r = await t.post({ action: 'admin-status' }, 'tadmin');
  assert.equal(r.status, 200); assert.equal(r.json.configured, true);
  assert.ok(!JSON.stringify(r.json).includes('secret-xyz'));
  const off = setup({ configured: false });
  assert.equal((await off.post({ action: 'admin-status' }, 'tadmin')).json.configured, false);
});

test('unknown actions and malformed bodies are rejected', async () => {
  const t = setup({ routes: tokenRoutes });
  assert.equal((await t.post({ action: 'nope' })).status, 400);
  const bad = await t.handler(new Request('https://x', { method: 'POST', headers: { authorization: 'Bearer ta' }, body: '{not json' }));
  assert.equal(bad.status, 400);
});

test('export link is stored only from Canva response, never from browser input, and only on own saved design', async () => {
  const t = setup({ routes: { ...tokenRoutes, 'GET /designs/DAF1': () => ok({ design: { id: 'DAF1', title: 'Card', urls: { edit_url: 'https://www.canva.com/design/DAF1/edit' } } }), 'GET /exports/JOB1': () => ok({ job: { status: 'success', urls: ['https://export.canva.com/real.pdf'] } }) } });
  await connect(t);
  // browser-supplied exportUrl is ignored
  await t.post({ action: 'save-design', canvaDesignId: 'DAF1', exportUrl: 'https://evil.example/phish' });
  assert.equal(t.designs.get(`${A}:DAF1`)!.export_url, '');
  // export-status on a design that is not saved changes nothing
  await t.post({ action: 'export-status', jobId: 'JOB1', canvaDesignId: 'OTHER1' });
  assert.equal(t.designs.has(`${A}:OTHER1`), false);
  // on the saved design it stores Canva's link
  await t.post({ action: 'export-status', jobId: 'JOB1', canvaDesignId: 'DAF1' });
  assert.equal(t.designs.get(`${A}:DAF1`)!.export_url, 'https://export.canva.com/real.pdf');
});

test('no response ever contains an access token, refresh token, client secret or token key', async () => {
  const t = setup({ routes: { ...tokenRoutes, 'GET /designs': () => ok({ items: [] }) } });
  await connect(t);
  const bodies = [await t.post({ action: 'status' }), await t.post({ action: 'list-designs' }), await t.post({ action: 'admin-status' }, 'tadmin'), await t.post({ action: 'start' })];
  const all = JSON.stringify(bodies.map((b) => b.json));
  for (const secret of ['AT1', 'RT1', 'secret-xyz']) assert.ok(!all.includes(secret), `leaked ${secret}`);
});

test('token key is read leniently (spaces, quotes, url-safe, hex) and must be 32 bytes', async () => {
  const raw = Buffer.from(Array.from({ length: 32 }, (_, i) => 250 - i));
  const std = raw.toString('base64');
  for (const v of [std, `  "${std}"\n`, std.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), raw.toString('hex')]) {
    assert.deepEqual(Buffer.from(parseTokenKey(v)), raw);
  }
  assert.equal(await decrypt(await encrypt('hello', `"${std}" `), std), 'hello');
  await assert.rejects(() => encrypt('x', Buffer.alloc(16, 1).toString('base64')), /32 characters/);
  const phrase = 'aB3dE5gH7jK9mN1pQ3sT5vW7yZ9bD1fH3jL5';
  assert.equal(await decrypt(await encrypt('hi', phrase), `"${phrase}"`), 'hi');
});
