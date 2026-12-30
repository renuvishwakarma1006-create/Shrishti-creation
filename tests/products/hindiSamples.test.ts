import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SAMPLE_DESCRIPTION_EN, HINDI_SAMPLE_TEXT, HINDI_SAMPLE_CATEGORIES } from '../../src/data/hindiSamples.ts';

test('every sample title and the shared description have Hindi', () => {
  assert.ok(HINDI_SAMPLE_TEXT[SAMPLE_DESCRIPTION_EN]);
  assert.equal(HINDI_SAMPLE_TEXT['Tea stall banner'], 'चाय स्टॉल बैनर');
  assert.equal(HINDI_SAMPLE_CATEGORIES['packaging-labels'].name, 'पैकेजिंग और लेबल');
  assert.equal(Object.keys(HINDI_SAMPLE_TEXT).length, 81);
});

test('no sample title or text names a client', () => {
  const all = Object.keys(HINDI_SAMPLE_TEXT).join(' ') + Object.values(HINDI_SAMPLE_TEXT).join(' ');
  for (const word of ['GETS', 'Hero', 'Raymond', 'Birla', 'Bajaj', 'Mewada', 'Geetanjali', 'Radharani', 'Sankalp']) assert.ok(!all.includes(word), word);
});

test('catalogue wedding-card titles get Hindi', async () => {
  const { hindiCardTitle, CARD_DESCRIPTION_HI } = await import('../../src/data/hindiSamples.ts');
  assert.equal(hindiCardTitle('Wedding card – design WC-07'), 'शादी कार्ड – डिज़ाइन WC-07');
  assert.equal(hindiCardTitle('Tea stall banner'), null);
  assert.ok(CARD_DESCRIPTION_HI.length > 20);
});
