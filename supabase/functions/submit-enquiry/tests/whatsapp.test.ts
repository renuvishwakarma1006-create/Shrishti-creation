// Run with:  node --experimental-strip-types --test supabase/functions/submit-enquiry/tests/whatsapp.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toWhatsappNumber, buildAckText, buildPayload, sendAck, configFromEnv } from '../whatsapp.ts';
import { handle } from '../../whatsapp-ack/index.ts';

const input = { phone: '98765 43210', customerName: 'Asha\nInjected', productName: 'Visiting Card', templateName: 'Classic' };

test('number normalisation', () => {
  assert.equal(toWhatsappNumber('98765 43210'), '919876543210');
  assert.equal(toWhatsappNumber('09876543210'), '919876543210');
  assert.equal(toWhatsappNumber('+91 98765-43210'), '919876543210');
  assert.equal(toWhatsappNumber('12345'), null);
  assert.equal(toWhatsappNumber('0123456789012'), null);
});

test('text is one line per field, no injected line breaks in names', () => {
  const t = buildAckText(input);
  assert.ok(t.startsWith('Hello Asha Injected!'));
  assert.ok(t.includes('• Product: Visiting Card'));
});

test('uses an approved template when configured, plain text otherwise', () => {
  const tpl = buildPayload('919876543210', input, { templateName: 'enquiry_received', templateLang: 'en' }) as any;
  assert.equal(tpl.type, 'template'); assert.equal(tpl.template.name, 'enquiry_received');
  assert.equal(tpl.template.components[0].parameters[0].text, 'Asha Injected');
  assert.equal((buildPayload('91x', input, {}) as any).type, 'text');
});

test('send: not configured, success, API refusal, network error — and the token is only in the header', async () => {
  assert.equal(await sendAck(input, {}), 'not-configured');
  let seen: any;
  const okFetch = (async (url: string, init: any) => { seen = { url, init }; return new Response('{}', { status: 200 }); }) as unknown as typeof fetch;
  assert.equal(await sendAck(input, { token: 'SECRET', phoneNumberId: '123' }, okFetch), 'sent');
  assert.equal(seen.url, 'https://graph.facebook.com/v21.0/123/messages');
  assert.equal(seen.init.headers.authorization, 'Bearer SECRET');
  assert.ok(!seen.init.body.includes('SECRET'));
  assert.equal(JSON.parse(seen.init.body).to, '919876543210');
  assert.equal(await sendAck(input, { token: 't', phoneNumberId: '1' }, (async () => new Response('no', { status: 400 })) as unknown as typeof fetch), 'failed');
  assert.equal(await sendAck(input, { token: 't', phoneNumberId: '1' }, (async () => { throw new Error('net'); }) as unknown as typeof fetch), 'failed');
  assert.equal(await sendAck({ ...input, phone: '123' }, { token: 't', phoneNumberId: '1' }), 'failed');
});

test('configFromEnv maps secret names', () => {
  const c = configFromEnv((k) => ({ WHATSAPP_TOKEN: 'a', WHATSAPP_PHONE_NUMBER_ID: 'b', WHATSAPP_TEMPLATE_NAME: 'c' } as Record<string, string>)[k]);
  assert.deepEqual([c.token, c.phoneNumberId, c.templateName, c.apiVersion], ['a', 'b', 'c', undefined]);
});

test('whatsapp-ack is closed without a secret, refuses browsers and wrong secrets, accepts the right one', async () => {
  const req = (headers: Record<string, string> = {}) => new Request('https://f/x', { method: 'POST', headers, body: JSON.stringify(input) });
  const env = () => undefined;
  assert.equal((await handle(req({ 'x-internal-secret': 'x' }), undefined, env)).status, 503);
  assert.equal((await handle(req(), 's3cret', env)).status, 403);
  assert.equal((await handle(req({ 'x-internal-secret': 'wrong' }), 's3cret', env)).status, 403);
  assert.equal((await handle(req({ 'x-internal-secret': 's3cret', origin: 'https://evil.example' }), 's3cret', env)).status, 403);
  assert.equal((await handle(new Request('https://f/x', { method: 'GET', headers: { 'x-internal-secret': 's3cret' } }), 's3cret', env)).status, 405);
  const ok = await handle(req({ 'x-internal-secret': 's3cret' }), 's3cret', env);
  assert.equal(ok.status, 200); assert.equal((await ok.json()).reason, 'not-configured');
  assert.equal(ok.headers.get('access-control-allow-origin'), null);
});
