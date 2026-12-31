// Product Manager (bulk upload) against a mocked Supabase. Usage: node e2e_products_mocked.mjs <dist-built-with-mock-env>
// Pictures are generated here (plain coloured PNGs), so no customer artwork is ever stored with the tests.
import { createRequire } from 'node:module';
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib'; import os from 'node:os';
const require = createRequire('/opt/node-tools/node_modules/');
const { chromium } = require('playwright');
const DIST = process.argv[2]; const PORT = 4611;
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.json': 'application/json' };
const server = http.createServer((q, r) => { let f = path.join(DIST, q.url.split('?')[0]); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(DIST, 'index.html'); r.writeHead(200, { 'content-type': mime[path.extname(f)] ?? 'application/octet-stream' }); r.end(fs.readFileSync(f)); }).listen(PORT);
const BASE = `http://localhost:${PORT}`;
const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*', 'access-control-expose-headers': 'content-range' };
let pass = 0, fail = 0; const ok = (name, c) => { (c ? pass++ : fail++); console.log((c ? 'PASS ' : 'FAIL ') + name); };
const ADMIN = '00000000-0000-0000-0000-0000000000ad';

// --- tiny PNG + ZIP builders
const crcTable = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc32 = (buf) => { let c = 0xffffffff; for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
function png(r, g, b, w = 24, h = 16) {
  const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td)); return Buffer.concat([len, td, crc]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
  const raw = Buffer.concat(Array.from({ length: h }, () => Buffer.concat([Buffer.from([0]), Buffer.from(Array.from({ length: w }, () => [r, g, b]).flat())])));
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
function zip(entries) { // stored (no compression)
  const parts = []; const central = []; let offset = 0;
  for (const [name, data] of entries) {
    const n = Buffer.from(name); const crc = crc32(data);
    const local = Buffer.alloc(30); local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(20, 4); local.writeUInt32LE(crc, 14); local.writeUInt32LE(data.length, 18); local.writeUInt32LE(data.length, 22); local.writeUInt16LE(n.length, 26);
    parts.push(local, n, data);
    const c = Buffer.alloc(46); c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); c.writeUInt16LE(20, 6); c.writeUInt32LE(crc, 16); c.writeUInt32LE(data.length, 20); c.writeUInt32LE(data.length, 24); c.writeUInt16LE(n.length, 28); c.writeUInt32LE(offset, 42);
    central.push(c, n); offset += 30 + n.length + data.length;
  }
  const cd = Buffer.concat(central); const end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(entries.length, 8); end.writeUInt16LE(entries.length, 10); end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(offset, 16);
  return Buffer.concat([...parts, cd, end]);
}
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'pm-'));
const red = png(220, 30, 60), blue = png(30, 60, 220), green = png(30, 180, 90), gold = png(240, 190, 30), slow = png(90, 90, 90), old = png(10, 10, 10);
const write = (name, buf) => { const p = path.join(TMP, name); fs.writeFileSync(p, buf); return p; };
const files = [write('school_flex-1.png', red), write('cafe 111.png', blue), write('fake.jpg', Buffer.from('<svg onload=alert(1)>')), write('already.png', old)];
const zipFile = write('batch.zip', zip([['designs/red-again.png', red], ['designs/green.png', green], ['__MACOSX/._green.png', Buffer.from('junk')], ['readme.txt', Buffer.from('hi')]]));
const { createHash } = await import('node:crypto');
const sha = (b) => createHash('sha256').update(b).digest('hex');

const browser = await chromium.launch();
async function newPage() {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 } }); const page = await ctx.newPage();
  const st = { storage: [], inflight: 0, peak: 0, services: [], images: [], uploads: [], failOnce: new Set([sha(gold)]), errors: [] };
  page.st = st;
  page.on('pageerror', (e) => st.errors.push(e.message));
  await ctx.addInitScript((id) => { localStorage.setItem('shrishti-lang', 'en'); localStorage.setItem('sb-mock-auth-token', JSON.stringify({ access_token: 'x.y.z', refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, user: { id, aud: 'authenticated', role: 'authenticated', email: 'owner@example.com', user_metadata: {}, app_metadata: {}, created_at: '2026-01-01T00:00:00Z' } })); }, ADMIN);
  await page.route('https://mock.supabase.co/**', async (route) => {
    const req = route.request(); const url = new URL(req.url()); const p = url.pathname;
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
    const reply = (status, body, extra = {}) => route.fulfill({ status, headers: { ...cors, 'content-type': 'application/json', ...extra }, body: JSON.stringify(body) });
    if (p.startsWith('/storage/v1/object/product-originals/')) {
      const obj = decodeURIComponent(p.replace('/storage/v1/object/product-originals/', ''));
      if (obj.startsWith('thumbs/')) return reply(200, { Key: obj });
      st.inflight++; st.peak = Math.max(st.peak, st.inflight);
      const fp = obj.split('/')[1].split('.')[0];
      await new Promise((r) => setTimeout(r, fp === sha(slow) ? 4000 : 500));
      st.inflight--;
      if (st.failOnce.has(fp)) { st.failOnce.delete(fp); return reply(500, { message: 'Temporary storage problem' }); }
      st.storage.push({ obj, auth: req.headers().authorization, upsert: req.headers()['x-upsert'] });
      return reply(200, { Key: obj });
    }
    if (p === '/rest/v1/admin_profiles') return reply(200, { id: ADMIN, email: 'owner@example.com', display_name: 'Owner', role: 'owner' });
    if (p === '/rest/v1/service_categories') return reply(200, [{ id: 'flex-advertising', name: 'Flex & advertising' }, { id: 'business-printing', name: 'Business printing' }]);
    if (p === '/rest/v1/services' && req.method() === 'HEAD') return route.fulfill({ status: 200, headers: { ...cors, 'content-range': '*/7' } });
    if (p === '/rest/v1/product_uploads' && req.method() === 'HEAD') return route.fulfill({ status: 200, headers: { ...cors, 'content-range': '*/2' } });
    if (p === '/rest/v1/services' && req.method() === 'POST') { st.services.push({ body: req.postDataJSON(), prefer: req.headers().prefer }); return reply(201, []); }
    if (p === '/rest/v1/product_images' && req.method() === 'GET') {
      const s = (url.searchParams.get('sha256') || '').replace('eq.', '');
      return reply(200, s === sha(old) ? [{ id: 'img-old', service_id: 'p-oldoldoldold' }] : []);
    }
    if (p === '/rest/v1/product_images' && req.method() === 'POST') { const b = req.postDataJSON(); st.images.push(b); return reply(201, { id: `img-${st.images.length}` }); }
    if (p === '/rest/v1/product_uploads' && req.method() === 'POST') { st.uploads.push(req.postDataJSON()); return reply(201, []); }
    if (p.startsWith('/rest/v1/')) return reply(200, []);
    if (p.startsWith('/auth/v1/user')) return reply(200, { id: ADMIN, email: 'owner@example.com' });
    return reply(200, {});
  });
  return page;
}
const states = (page) => page.$$eval('[data-testid="pm-item"]', (els) => els.map((e) => ({ name: e.querySelector('p').textContent, badge: e.querySelector('span[class*="rounded-full"]')?.textContent ?? e.innerText })));
const stateOf = async (page, name) => (await page.locator('[data-testid="pm-item"]', { hasText: name }).first().innerText());

{ const page = await newPage(); const st = page.st;
  await page.goto(BASE + '/admin'); await page.waitForTimeout(1500);
  await page.getByRole('button', { name: /^Product Manager/ }).click(); await page.waitForSelector('[data-testid="product-manager"]');
  ok('Product Manager opens from the Admin menu', true);
  await page.waitForSelector('[data-testid="pm-counts"]');
  ok('dashboard shows drafts, awaiting approval, published and failed counts', /Drafts/.test(await page.locator('[data-testid="pm-counts"]').innerText()) && /Failed uploads/.test(await page.locator('[data-testid="pm-counts"]').innerText()));
  await page.setInputFiles('[data-testid="pm-input"]', [...files, zipFile]);
  await page.waitForSelector('[data-testid="pm-item"]');
  const n = await page.locator('[data-testid="pm-item"]').count();
  ok('pictures and the ZIP are added (ZIP junk and text files skipped): 6 items', n === 6);
  ok('each item shows a preview picture', (await page.locator('[data-testid="pm-item"] img').count()) === 6);
  // bulk category: select the two ZIP pictures
  await page.getByLabel('Select red-again.png').check(); await page.getByLabel('Select green.png').check();
  await page.getByLabel('Category for selected pictures').selectOption('business-printing');
  await page.click('[data-testid="pm-assign"]');
  ok('bulk category assignment updates the selected pictures only', (await page.getByLabel('Category for green.png').inputValue()) === 'business-printing' && (await page.getByLabel('Category for cafe 111.png').inputValue()) === 'flex-advertising');
  await page.click('[data-testid="pm-start"]');
  await page.waitForFunction(() => /0 waiting/.test(document.querySelector('[data-testid="pm-summary"]')?.textContent ?? ''), null, { timeout: 30000 });
  const summary = await page.locator('[data-testid="pm-summary"]').innerText();
  ok('upload finishes with a summary', /6 picture/.test(summary));
  ok('no more than 3 uploads run at the same time', st.peak <= 3 && st.peak >= 2);
  ok('a fake picture (wrong bytes) is refused before upload', /Not allowed/i.test(await stateOf(page, 'fake.jpg')));
  ok('the same picture twice in one batch is uploaded once (duplicate skipped)', /Duplicate/i.test(await stateOf(page, 'red-again.png')) && st.storage.filter((s) => s.obj.includes(sha(red))).length === 1);
  ok('a picture already uploaded earlier is skipped', /Duplicate/i.test(await stateOf(page, 'already.png')) && !st.storage.some((s) => s.obj.includes(sha(old))));
  ok('originals go to the private bucket under their fingerprint, never overwriting', st.storage.every((s) => s.obj.startsWith('originals/') && s.upsert === 'false' && /^Bearer /.test(s.auth)));
  const svc = st.services.map((s) => s.body);
  ok('each new picture becomes a Draft product with no price', svc.length === 3 && svc.every((b) => b.workflow_status === 'draft' && !('price_from' in b) && !('price_mode' in b) && !('discount_percent' in b)));
  ok('product ids come from the fingerprint and retries never duplicate (insert-or-ignore)', svc.every((b) => /^p-[0-9a-f]{12}$/.test(b.id)) && st.services.every((s) => /ignore-duplicates/.test(s.prefer || '')));
  ok('chosen categories are saved', svc.find((b) => b.id === `p-${sha(green).slice(0, 12)}`)?.category_id === 'business-printing' && svc.find((b) => b.id === `p-${sha(blue).slice(0, 12)}`)?.category_id === 'flex-advertising');
  ok('readable titles are suggested from file names', svc.some((b) => b.title === 'School flex 1') && svc.some((b) => b.title === 'Cafe 111'));
  ok('picture records keep type, size and fingerprint as originals', st.images.length === 3 && st.images.every((i) => i.kind === 'original' && i.storage_bucket === 'product-originals' && i.sha256.length === 64 && i.mime_type === 'image/png'));
  ok('every outcome is logged (uploaded / duplicate / failed)', st.uploads.filter((u) => u.status === 'uploaded').length === 3 && st.uploads.filter((u) => u.status === 'duplicate').length === 2 && st.uploads.filter((u) => u.status === 'failed').length === 1);
  ok('no page errors', st.errors.length === 0);

  // failure + retry, and cancel
  await page.setInputFiles('[data-testid="pm-input"]', [write('gold.png', gold), write('slow.png', slow)]);
  await page.waitForFunction(() => document.querySelectorAll('[data-testid="pm-item"]').length === 8);
  await page.click('[data-testid="pm-start"]');
  await page.waitForFunction(() => /Uploading/i.test([...document.querySelectorAll('[data-testid="pm-item"]')].find((e) => e.textContent.includes('slow.png'))?.textContent ?? ''), null, { timeout: 10000 });
  await page.locator('[data-testid="pm-item"]', { hasText: 'slow.png' }).getByRole('button', { name: /Cancel/ }).click();
  await page.waitForFunction(() => /0 waiting/.test(document.querySelector('[data-testid="pm-summary"]')?.textContent ?? ''), null, { timeout: 30000 });
  ok('a temporary storage failure is shown as Failed with the reason', /Failed/i.test(await stateOf(page, 'gold.png')) && /Temporary storage problem/.test(await stateOf(page, 'gold.png')));
  ok('an upload can be cancelled while it runs, and nothing is saved for it', /Cancelled/i.test(await stateOf(page, 'slow.png')) && !st.services.some((s) => s.body.id === `p-${sha(slow).slice(0, 12)}`));
  await page.locator('[data-testid="pm-item"]', { hasText: 'gold.png' }).getByRole('button', { name: /Retry/ }).click();
  await page.waitForFunction(() => /Uploaded/i.test([...document.querySelectorAll('[data-testid="pm-item"]')].find((e) => e.textContent.includes('gold.png'))?.textContent ?? ''), null, { timeout: 20000 });
  ok('retry uploads it successfully, as one product', st.services.filter((s) => s.body.id === `p-${sha(gold).slice(0, 12)}`).length === 1);
  await page.getByRole('button', { name: 'Clear finished' }).click();
  ok('Clear finished keeps only the cancelled item', (await page.locator('[data-testid="pm-item"]').count()) === 1);
  await page.context().close(); }

{ const page = await newPage();
  await page.goto(BASE + '/'); await page.waitForTimeout(800);
  ok('customers never see the Product Manager on the public site', !(await page.locator('body').innerText()).includes('Product Manager'));
  await page.context().close(); }

console.log(`\n${pass} passed, ${fail} failed`); await browser.close(); server.close(); fs.rmSync(TMP, { recursive: true, force: true }); process.exit(fail ? 1 : 0);
