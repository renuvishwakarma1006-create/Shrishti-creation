// Run with:  node --experimental-strip-types --test supabase/functions/design-preview/tests/handler.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHandler, DEFAULT_ALLOWED_ORIGINS, parseAllowedOrigins, previewMarker, type Backend } from '../handler.ts';

const A = { id: '11111111-1111-1111-1111-111111111111', token: 'token-for-A-1234' };
const B = { id: '22222222-2222-2222-2222-222222222222', token: 'token-for-B-5678' };
const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(100, 1)]);
const dataUrl = (buf: Buffer, mime = 'png') => `data:image/${mime};base64,${buf.toString('base64')}`;

function fake() {
  const rows = [A, B];
  const log: string[] = [];
  const objects = new Map<string, number>();
  const backend: Backend = {
    async findProject(id, token) { return rows.find((r) => r.id === id && r.token === token) ? { id } : null; },
    async findProjectByToken(token) { const r = rows.find((x) => x.token === token); return r ? { id: r.id } : null; },
    async upload(path, bytes, ct) { log.push(`upload ${path} ${ct}`); objects.set(path, bytes.length); },
    async setPreviewMarker(id, marker) { log.push(`marker ${id} ${marker}`); },
    async recordAsset(id, path) { log.push(`asset ${id} ${path}`); },
    async sign(path) { return objects.has(path) ? `https://signed.example/${path}?t=1` : null; },
  };
  return { handler: createHandler(backend), log, objects };
}
const post = (body: unknown) => new Request('https://f/design-preview', { method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body) });

test('uploads the preview for the matching project only', async () => {
  const { handler, log } = fake();
  const res = await handler(post({ token: A.token, projectId: A.id, dataUrl: dataUrl(png), label: 'Card' }));
  assert.equal(res.status, 200);
  assert.deepEqual(log, [`upload ${A.id}/preview.png image/png`, `marker ${A.id} ${previewMarker(A.id)}`, `asset ${A.id} ${A.id}/preview.png`]);
});

test('customer A cannot overwrite customer B (B id + A token)', async () => {
  const { handler, log } = fake();
  const res = await handler(post({ token: A.token, projectId: B.id, dataUrl: dataUrl(png) }));
  assert.equal(res.status, 404);
  assert.deepEqual(await res.json(), { error: 'not authorised' });
  assert.equal(log.length, 0);
});

test('wrong token, unknown project and malformed values all give the identical generic 404', async () => {
  const { handler, log } = fake();
  const cases = [
    { token: 'wrong-token-9999', projectId: A.id },
    { token: A.token, projectId: '99999999-9999-9999-9999-999999999999' },
    { token: 'a b', projectId: A.id },
    { token: A.token, projectId: '../../etc/passwd' },
    { token: A.token, projectId: `${A.id}/../${B.id}` },
    { token: 12345, projectId: A.id },
    {},
  ];
  const bodies = [];
  for (const c of cases) {
    const res = await handler(post({ ...c, dataUrl: dataUrl(png) }));
    assert.equal(res.status, 404);
    bodies.push(await res.text());
  }
  assert.equal(new Set(bodies).size, 1);
  assert.equal(log.length, 0);
});

test('storage path is derived from the DB id, not from request fields', async () => {
  const { handler, log } = fake();
  await handler(post({ token: A.token, projectId: A.id, dataUrl: dataUrl(png), path: '../' + B.id + '/preview.png', bucket: 'public-assets' }));
  assert.ok(log.every((l) => !l.includes(B.id) && !l.includes('..')));
});

test('rejects non-images, wrong magic bytes, svg, html and oversize', async () => {
  const { handler, log } = fake();
  const bad = [
    dataUrl(Buffer.from('<svg onload=alert(1)>'), 'png'),
    `data:image/svg+xml;base64,${Buffer.from('<svg/>').toString('base64')}`,
    `data:text/html;base64,${Buffer.from('<script>').toString('base64')}`,
    'not a data url',
    123,
  ];
  for (const d of bad) assert.equal((await handler(post({ token: A.token, projectId: A.id, dataUrl: d }))).status, 415);
  const big = Buffer.concat([png, Buffer.alloc(4 * 1024 * 1024)]);
  assert.equal((await handler(post({ token: A.token, projectId: A.id, dataUrl: dataUrl(big) }))).status, 413);
  assert.equal(log.length, 0);
});

test('a ~1.8MB real-size PNG is accepted', async () => {
  const { handler } = fake();
  const real = Buffer.concat([png, Buffer.alloc(1_800_000, 7)]);
  assert.equal((await handler(post({ token: A.token, projectId: A.id, dataUrl: dataUrl(real) }))).status, 200);
});

test('invalid JSON -> 400, bad method -> 405, OPTIONS -> 204', async () => {
  const { handler } = fake();
  assert.equal((await handler(post('{nope'))).status, 400);
  assert.equal((await handler(new Request('https://f/x', { method: 'DELETE' }))).status, 405);
  assert.equal((await handler(new Request('https://f/x', { method: 'OPTIONS' }))).status, 204);
});

test('GET returns a signed URL only for the token owner, generic 404 otherwise', async () => {
  const { handler } = fake();
  await handler(post({ token: A.token, projectId: A.id, dataUrl: dataUrl(png) }));
  const ok = await handler(new Request(`https://f/design-preview?token=${A.token}`));
  assert.equal(ok.status, 200);
  assert.match((await ok.json()).url, new RegExp(`/${A.id}/preview.png`));
  const noPreview = await handler(new Request(`https://f/design-preview?token=${B.token}`));
  assert.equal(noPreview.status, 404);
  const wrong = await handler(new Request('https://f/design-preview?token=wrong-token-9999'));
  const bad = await handler(new Request('https://f/design-preview?token=a%20b'));
  assert.equal(await wrong.text(), await bad.text());
  assert.equal(wrong.status, 404);
});

test('backend failure -> 500 with no internals leaked', async () => {
  const handler = createHandler({
    findProject: async () => { throw new Error('secret db detail'); },
    findProjectByToken: async () => null, upload: async () => {}, setPreviewMarker: async () => {}, recordAsset: async () => {}, sign: async () => null,
  });
  const res = await handler(post({ token: A.token, projectId: A.id, dataUrl: dataUrl(png) }));
  assert.equal(res.status, 500);
  assert.ok(!(await res.text()).includes('secret'));
});

test("POST {action:'url'} behaves like GET", async () => {
  const { handler } = fake();
  await handler(post({ token: A.token, projectId: A.id, dataUrl: dataUrl(png) }));
  const ok = await handler(post({ action: 'url', token: A.token }));
  assert.equal(ok.status, 200);
  assert.equal((await handler(post({ action: 'url', token: 'wrong-token-9999' }))).status, 404);
  assert.equal((await handler(post({ action: 'url' }))).status, 404);
});

const withOrigin = (origin: string, init: RequestInit & { url?: string } = {}) =>
  new Request(init.url ?? 'https://f/design-preview', { method: init.method ?? 'POST', headers: { origin }, body: init.body });

test('CORS: production and local-dev origins are allowed and echoed (no wildcard)', async () => {
  const { handler } = fake();
  for (const origin of ['https://shrishti-creation.vercel.app', 'http://localhost:5173', 'http://127.0.0.1:5173', 'http://localhost:4173']) {
    const pre = await handler(withOrigin(origin, { method: 'OPTIONS' }));
    assert.equal(pre.status, 204);
    assert.equal(pre.headers.get('access-control-allow-origin'), origin);
    assert.equal(pre.headers.get('vary'), 'Origin');
    const res = await handler(withOrigin(origin, { body: JSON.stringify({ action: 'url', token: A.token }) }));
    assert.equal(res.headers.get('access-control-allow-origin'), origin);
  }
});

test('CORS: other origins are refused with 403 and get no allow-origin header, and no work is done', async () => {
  const { handler, log } = fake();
  for (const origin of ['https://evil.example', 'https://shrishti-creation.vercel.app.evil.example', 'http://shrishti-creation.vercel.app', 'https://other-project.vercel.app', 'http://localhost:9999', 'null']) {
    const pre = await handler(withOrigin(origin, { method: 'OPTIONS' }));
    assert.equal(pre.status, 403);
    assert.equal(pre.headers.get('access-control-allow-origin'), null);
    const res = await handler(withOrigin(origin, { body: JSON.stringify({ token: A.token, projectId: A.id, dataUrl: dataUrl(png) }) }));
    assert.equal(res.status, 403);
    assert.equal(res.headers.get('access-control-allow-origin'), null);
  }
  assert.equal(log.length, 0);
});

test('CORS: a request without an Origin header (server tool) is not blocked but still needs a valid token', async () => {
  const { handler } = fake();
  assert.equal((await handler(post({ token: 'wrong-token-9999', projectId: A.id, dataUrl: dataUrl(png) }))).status, 404);
  assert.equal((await handler(post({ token: A.token, projectId: A.id, dataUrl: dataUrl(png) }))).status, 200);
});

test('ALLOWED_ORIGINS adds exact origins only: no wildcards, junk or paths', () => {
  const list = parseAllowedOrigins('https://shrishti.example/, https://*.vercel.app, javascript:alert(1), https://a.example/path, ,http://b.example');
  assert.ok(list.includes('https://shrishti.example') && list.includes('http://b.example'));
  assert.ok(!list.some((o) => o.includes('*') || o.includes('javascript') || o.includes('/path')));
  assert.deepEqual(parseAllowedOrigins(undefined), DEFAULT_ALLOWED_ORIGINS);
});
