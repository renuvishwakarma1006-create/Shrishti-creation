import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHandler, decodeBase64, sniffImage, PATH_PATTERN, MAX_PER_IP, MAX_BYTES } from '../core.ts';

const png = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
const b64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes));
const post = (body: unknown, headers: Record<string, string> = {}) =>
  new Request('https://x.test/functions/v1/upload-design', { method: 'POST', headers: { 'content-type': 'application/json', origin: 'https://shrishti-creation.vercel.app', ...headers }, body: JSON.stringify(body) });

function setup() {
  const stored: { path: string; size: number; type: string }[] = [];
  const handler = createHandler({ async put(path, bytes, type) { stored.push({ path, size: bytes.length, type }); } });
  return { stored, handler };
}

test('sniffImage recognises png, jpeg, webp and refuses the rest', () => {
  assert.equal(sniffImage(png)?.ext, 'png');
  assert.equal(sniffImage(Uint8Array.from([0xff, 0xd8, 0xff, 0xe0]))?.ext, 'jpg');
  assert.equal(sniffImage(Uint8Array.from([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]))?.ext, 'webp');
  assert.equal(sniffImage(new TextEncoder().encode('<svg onload=alert(1)>')), null);
  assert.equal(sniffImage(new TextEncoder().encode('%PDF-1.4')), null);
});

test('decodeBase64 rejects garbage and accepts data urls', () => {
  assert.equal(decodeBase64('not base64!!'), null);
  assert.deepEqual(Array.from(decodeBase64(`data:image/png;base64,${b64(png)}`)!), Array.from(png));
});

test('stores a valid picture under a random private path', async () => {
  const { stored, handler } = setup();
  const res = await handler(post({ image: b64(png) }));
  assert.equal(res.status, 200);
  const { path } = await res.json();
  assert.match(path, PATH_PATTERN);
  assert.equal(stored.length, 1);
  assert.equal(stored[0].type, 'image/png');
});

test('refuses a file that only claims to be an image', async () => {
  const { stored, handler } = setup();
  const res = await handler(post({ image: btoa('<html><script>alert(1)</script></html>') }));
  assert.equal(res.status, 400);
  assert.equal(stored.length, 0);
});

test('refuses a picture over the size limit', async () => {
  const { stored, handler } = setup();
  const big = new Uint8Array(MAX_BYTES + 1);
  big.set(png);
  const res = await handler(post({ image: Buffer.from(big).toString('base64') }));
  assert.ok([400, 413].includes(res.status));
  assert.equal(stored.length, 0);
});

test('refuses other origins and the honeypot stores nothing', async () => {
  const { stored, handler } = setup();
  assert.equal((await handler(post({ image: b64(png) }, { origin: 'https://evil.test' }))).status, 403);
  const res = await handler(post({ image: b64(png), website: 'x' }));
  assert.equal(res.status, 200);
  assert.equal(stored.length, 0);
});

test('throttles one address', async () => {
  const { handler } = setup();
  for (let i = 0; i < MAX_PER_IP; i++) assert.equal((await handler(post({ image: b64(png) }, { 'x-forwarded-for': '1.2.3.4' }))).status, 200);
  assert.equal((await handler(post({ image: b64(png) }, { 'x-forwarded-for': '1.2.3.4' }))).status, 429);
  assert.equal((await handler(post({ image: b64(png) }, { 'x-forwarded-for': '5.6.7.8' }))).status, 200);
});
