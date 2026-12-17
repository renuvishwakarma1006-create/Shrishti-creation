import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { handle, verifyChallenge } from '../core.ts';

const url = (q: string) => `https://x.test/functions/v1/whatsapp-webhook?${q}`;

test('handshake echoes the challenge only for the right token', async () => {
  const ok = await handle(new Request(url('hub.mode=subscribe&hub.verify_token=tok&hub.challenge=123')), { verifyToken: 'tok' });
  assert.equal(ok.status, 200);
  assert.equal(await ok.text(), '123');
  const bad = await handle(new Request(url('hub.mode=subscribe&hub.verify_token=no&hub.challenge=123')), { verifyToken: 'tok' });
  assert.equal(bad.status, 403);
});

test('handshake refuses when no token is configured', () => {
  assert.equal(verifyChallenge(new URLSearchParams('hub.mode=subscribe&hub.verify_token=a&hub.challenge=1'), undefined), null);
});

test('POST is accepted without an app secret, and checked with one', async () => {
  const body = '{"entry":[]}';
  assert.equal((await handle(new Request(url(''), { method: 'POST', body }), {})).status, 200);
  const sig = 'sha256=' + createHmac('sha256', 's3').update(body).digest('hex');
  assert.equal((await handle(new Request(url(''), { method: 'POST', body, headers: { 'x-hub-signature-256': sig } }), { appSecret: 's3' })).status, 200);
  assert.equal((await handle(new Request(url(''), { method: 'POST', body, headers: { 'x-hub-signature-256': 'sha256=00' } }), { appSecret: 's3' })).status, 401);
  assert.equal((await handle(new Request(url(''), { method: 'POST', body }), { appSecret: 's3' })).status, 401);
});

test('other methods are refused', async () => {
  assert.equal((await handle(new Request(url(''), { method: 'DELETE' }), {})).status, 405);
});

test('stray whitespace around the secret does not break the check', async () => {
  const res = await handle(new Request(url('hub.mode=subscribe&hub.verify_token=tok&hub.challenge=9')), { verifyToken: ' tok\n' });
  assert.equal(res.status, 200);
});
