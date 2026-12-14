import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildMessage, buildWhatsAppUrl, STUDIO_WHATSAPP } from './whatsapp.ts';

test('link opens the studio number with the design title and customer details', () => {
  const url = buildWhatsAppUrl({ designTitle: 'Happy Diwali', customerName: 'Asha', note: '100 cards' });
  assert.ok(url.startsWith(`https://wa.me/${STUDIO_WHATSAPP}?text=`));
  const text = decodeURIComponent(url.split('?text=')[1]);
  assert.match(text, /Happy Diwali/);
  assert.match(text, /Asha/);
  assert.match(text, /100 cards/);
  assert.match(text, /share the Canva link/);
});

test('works with no details and strips control characters and long input', () => {
  const text = buildMessage({ designTitle: '', customerName: undefined, note: 'a'.repeat(1000) + '\n\u0000x' });
  assert.ok(text.length < 700);
  assert.doesNotMatch(text, /[\u0000-\u001F]/);
  assert.match(buildMessage({}), /Hello Shrishti Creation Point, I have finished my design in Canva\./);
});

test('rejects an invalid WhatsApp number', () => {
  assert.throws(() => buildWhatsAppUrl({}, '123'), /Invalid/);
  assert.throws(() => buildWhatsAppUrl({}, 'abc'), /Invalid/);
});
