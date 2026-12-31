// Sample designs (migration 015): once published they show in their category with the picture, no price, and Hindi text.
// Usage: node e2e_samples_mocked.mjs <dist-built-with-mock-env>
import { createRequire } from 'node:module';
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const { chromium } = createRequire('/opt/node-tools/node_modules/')('playwright');
const DIST = process.argv[2]; const PORT = 4612;
const mime = { '.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png', '.jpg': 'image/jpeg','.webp':'image/webp','.jpg':'image/jpeg','.json':'application/json' };
const srv = http.createServer((q, r) => { let f = path.join(DIST, decodeURIComponent(q.url.split('?')[0])); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(DIST, 'index.html'); r.writeHead(200, { 'content-type': mime[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(PORT);
const BASE = `http://localhost:${PORT}`;
const cors = { 'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*' };
let pass = 0, fail = 0; const ok = (n, c) => { (c ? pass++ : fail++); console.log((c ? 'PASS ' : 'FAIL ') + n); };
const DESC = 'Sample design from our studio. We make it for you with your own business name, photos, colours, contact details and size, then print it. The studio confirms the price.';
const cats = [
  { id: 'flex-advertising', name: 'Flex & advertising', description: 'Flex', accent: '#1e2024', sort_order: 4, status: 'active' },
  { id: 'packaging-labels', name: 'Packaging & labels', description: 'Bag, packet and water bottle label designs with your brand.', accent: '#1e2024', sort_order: 8, status: 'active' },
];
const svc = (id, cat, title, ord) => ({ id, category_id: cat, title, description: DESC, image: `/designs/samples/${id}.jpg`, price_from: null, price_note: '', canva_spec: null, delivery_note: '', status: 'active', sort_order: ord });
const services = [svc('sd-093', 'flex-advertising', 'Tea stall banner', 169), svc('sd-099', 'packaging-labels', 'Mineral water bottle label', 175), svc('sd-043', 'packaging-labels', 'Cattle feed bag – green', 137)];
const browser = await chromium.launch();
async function newPage(lang) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } }); const page = await ctx.newPage();
  await ctx.addInitScript((l) => localStorage.setItem('shrishti-lang', l), lang);
  page.on('pageerror', (e) => console.log('  pageerror', e.message));
  await page.route('https://mock.supabase.co/**', async (route) => {
    const req = route.request(); const p = new URL(req.url()).pathname;
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
    const body = p.endsWith('/service_categories') ? cats : p.endsWith('/services') ? services : p.startsWith('/rest/v1/') ? [] : {};
    return route.fulfill({ status: 200, headers: { ...cors, 'content-type': 'application/json' }, body: JSON.stringify(body) });
  });
  return page;
}
const files = fs.readdirSync(path.join(DIST, 'designs/samples')).filter((f) => f.endsWith('.jpg'));
ok(`80 sample pictures ship with the site (found ${files.length})`, files.length === 80);
{ const page = await newPage('en'); await page.goto(BASE + '/services'); await page.waitForTimeout(900);
  const body = await page.locator('body').innerText();
  ok('new category is listed', /Packaging & labels/i.test(body)); if (!/Packaging/i.test(body)) console.log(body.slice(0, 1500));
  await page.goto(BASE + '/services/packaging-labels'); await page.waitForTimeout(900);
  const b2 = await page.locator('body').innerText();
  ok('category page lists its sample designs', /Mineral water bottle label/.test(b2) && /Cattle feed bag/.test(b2));
  ok('no rupee price is shown for unpriced samples', !/₹\s?\d/.test(b2));
  const imgs = await page.evaluate(() => [...document.images].filter((i) => i.src.includes('/designs/samples/')).map((i) => ({ src: i.src, w: i.naturalWidth })));
  ok(`sample pictures load (${imgs.length})`, imgs.length >= 2 && imgs.every((i) => i.w > 100));
  await page.goto(BASE + '/services/packaging-labels/sd-099'); await page.waitForTimeout(900);
  const b3 = await page.locator('body').innerText();
  ok('product page shows title and quote button', /Mineral water bottle label/.test(b3) && /quote/i.test(b3));
  await page.context().close(); }
{ const page = await newPage('hi'); await page.goto(BASE + '/services/packaging-labels'); await page.waitForTimeout(900);
  const b = await page.locator('body').innerText();
  ok('Hindi: category name', /पैकेजिंग और लेबल/.test(b));
  ok('Hindi: sample titles', /मिनरल वाटर बोतल लेबल/.test(b) && /पशु आहार बोरी – हरी/.test(b));
  ok('Hindi: no English title left', !/Mineral water bottle label/.test(b));
  await page.goto(BASE + '/services/flex-advertising/sd-093'); await page.waitForTimeout(900);
  const b2 = await page.locator('body').innerText();
  ok('Hindi: product description', /हमारे स्टूडियो का नमूना डिज़ाइन/.test(b2));
  await page.context().close(); }
await browser.close(); srv.close();
console.log(`\n${pass} pass, ${fail} fail`); process.exit(fail ? 1 : 0);
