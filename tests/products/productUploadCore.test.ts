import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sniffImage, isZipImageEntry, titleFromFileName, productIdFor, originalPathFor, runPool, summarize, canRetry, isFinished } from '../../src/lib/productUploadCore.ts';

test('file type comes from the bytes, not the name', () => {
  assert.equal(sniffImage(new Uint8Array([0xff, 0xd8, 0xff, 0xe0])), 'image/jpeg');
  assert.equal(sniffImage(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])), 'image/png');
  assert.equal(sniffImage(new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50])), 'image/webp');
  assert.equal(sniffImage(new TextEncoder().encode('<svg onload=alert(1)>')), null);
  assert.equal(sniffImage(new Uint8Array([0x25, 0x50, 0x44, 0x46])), null);
});
test('ZIP entries: pictures only, no hidden or macOS files', () => {
  assert.ok(isZipImageEntry('bori 4.jpg.jpeg'));
  assert.ok(isZipImageEntry('folder/a.PNG'));
  assert.ok(!isZipImageEntry('__MACOSX/._a.jpg'));
  assert.ok(!isZipImageEntry('.hidden.jpg'));
  assert.ok(!isZipImageEntry('notes.pdf'));
  assert.ok(!isZipImageEntry('dir/'));
});
test('starting titles are readable and never empty', () => {
  assert.equal(titleFromFileName('sankalp coaching1.jpg.jpeg'), 'Sankalp coaching 1');
  assert.equal(titleFromFileName('School_Flex-3.png'), 'School Flex 3');
  assert.equal(titleFromFileName('3d shree yantra.jpg.jpeg'), '3d shree yantra');
  assert.equal(titleFromFileName('.jpg'), 'Untitled design');
});
test('ids and paths come from the fingerprint, so retries reuse them', () => {
  const sha = 'ab'.repeat(32);
  assert.equal(productIdFor(sha), 'p-abababababab');
  assert.equal(originalPathFor(sha, 'image/jpeg'), `originals/${sha}.jpg`);
});
test('runPool never runs more than the limit at once and finishes every item', async () => {
  let running = 0; let peak = 0; const done: number[] = [];
  await runPool([1, 2, 3, 4, 5, 6, 7], 3, async (n) => { running++; peak = Math.max(peak, running); await new Promise((r) => setTimeout(r, 5)); if (n === 4) { running--; throw new Error('x'); } done.push(n); running--; });
  assert.equal(peak, 3); assert.deepEqual(done.sort(), [1, 2, 3, 5, 6, 7]);
});
test('summary and retry rules', () => {
  assert.deepEqual(summarize(['done', 'duplicate', 'failed', 'queued', 'cancelled', 'uploading']), { total: 6, done: 1, duplicate: 1, failed: 2, waiting: 2 });
  assert.ok(canRetry('failed') && canRetry('cancelled') && !canRetry('done'));
  assert.ok(isFinished('duplicate') && !isFinished('failed'));
});
