// Hindi mode: every public route should show no English sentence. Usage: node e2e_hindi_mocked.mjs <dist-built-with-mock-env>
import { createRequire } from 'node:module';
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const { chromium } = createRequire('/opt/node-tools/node_modules/')('playwright');
const DIST = process.argv[2]; const PORT = 4597;
const mime = { '.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png', '.jpg': 'image/jpeg','.json':'application/json' };
const srv = http.createServer((q, r) => { let f = path.join(DIST, q.url.split('?')[0]); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(DIST, 'index.html'); r.writeHead(200, { 'content-type': mime[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(PORT);
const BASE = `http://localhost:${PORT}`;
const cors = { 'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*' };
let pass = 0, fail = 0; const ok = (n, c) => { (c ? pass++ : fail++); console.log((c ? 'PASS ' : 'FAIL ') + n); };
const browser = await chromium.launch();
async function newPage(lang, w = 1440, h = 900) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h } }); const page = await ctx.newPage();
  await ctx.addInitScript((l) => { if (!localStorage.getItem('shrishti-lang')) localStorage.setItem('shrishti-lang', l); }, lang);
  page.on('pageerror', (e) => console.log('  pageerror', e.message));
  await page.route('https://mock.supabase.co/**', async (route) => {
    const req = route.request(); const p = new URL(req.url()).pathname;
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
    return route.fulfill({ status: 200, headers: { ...cors, 'content-type': 'application/json' }, body: p.startsWith('/rest/v1/') ? '[]' : '{}' });
  });
  return page;
}
// Words that may stay in Latin script: brands and products.
const KEEP = /^(WhatsApp|UPI|Razorpay|Instagram|YouTube|Facebook|Google|Drive|PNG|JPG|JPEG|WebP|PDF|A4|SHRISHTI|Shrishti|Creation|Point|Manoj|Vishwakarma|Owner|add|confirm|to|ShrishtiCreation99|gmail|com|shrishti|creation|sjp|Shujalpur|Madhya|Pradesh|Shri|Nagar|Colony|mandi|Monday|Saturday|am|pm|https|drive|google|EMI|ID)$/i;
const ROUTES = ['/', '/services', '/services/wedding-invitations', '/services/wedding-invitations/hindu-wedding-invitations', '/quote', '/quote?own=1', '/quote?service=visiting-cards&intent=order', '/pricing', '/business', '/business/restaurant', '/designs', '/portfolio', '/about', '/contact', '/faq', '/privacy', '/terms', '/refund-policy', '/delivery-policy', '/orders', '/cart', '/reviews'];
const english = (raw) => {
  const text = raw.replace(/\[[^\]]*\]/g, ' ');
  const out = [];
  for (const line of text.split('\n')) {
    const words = line.match(/[A-Za-z][A-Za-z'’.-]*/g) ?? [];
    let run = []; let best = [];
    for (const w of line.split(/\s+/)) { if (/^[A-Za-z][A-Za-z'’.,!?:;-]*$/.test(w) && !KEEP.test(w.replace(/[.,!?:;]+$/, ''))) run.push(w); else { if (run.length > best.length) best = run; run = []; } }
    if (run.length > best.length) best = run;
    if (best.length >= 3 && words.length) out.push(line.trim().slice(0, 140));
  }
  return out;
};
for (const route of ROUTES) {
  const page = await newPage('hi'); await page.goto(BASE + route); await page.waitForTimeout(900);
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight)); await page.waitForTimeout(300);
  const body = await page.locator('body').innerText();
  const attrs = await page.evaluate(() => [...document.querySelectorAll('[placeholder],[aria-label],[title]')].map((e) => e.getAttribute('placeholder') || e.getAttribute('aria-label') || e.getAttribute('title')).join('\n'));
  const hits = [...new Set([...english(body), ...english(attrs)])];
  ok(`Hindi ${route}: no English sentences${hits.length ? ' -> ' + JSON.stringify(hits.slice(0, 6)) : ''}`, hits.length === 0);
  ok(`Hindi ${route}: has Devanagari`, /[\u0900-\u097F]/.test(body));
  await page.context().close();
}
// switching language live and back, and persistence over reload
{ const page = await newPage('en'); await page.goto(BASE + '/services'); await page.waitForTimeout(600);
  ok('English default shows English', /Design and print/i.test(await page.locator('body').innerText()));
  
  const sel = page.locator('[data-testid="language-select"]'); if (await sel.count()) await sel.first().selectOption('hi');
  await page.waitForTimeout(500);
  ok('after switch the page is Hindi without reload', /डिज़ाइन और प्रिंट/.test(await page.locator('body').innerText()));
  await page.reload(); await page.waitForTimeout(600);
  ok('Hindi persists after reload', /डिज़ाइन और प्रिंट/.test(await page.locator('body').innerText()));
  await page.goto(BASE + '/services/wedding-invitations/hindu-wedding-invitations'); await page.waitForTimeout(500);
  ok('service title is Hindi', /हिंदू शादी के निमंत्रण/.test(await page.locator('h1').first().innerText()));
  if (await sel.count()) await sel.first().selectOption('en'); await page.waitForTimeout(400);
  ok('back to English restores the title', /Hindu wedding invitations/i.test(await page.locator('h1').first().innerText()));
  await page.context().close(); }
console.log(`\n${pass} passed, ${fail} failed`); await browser.close(); srv.close(); process.exit(fail ? 1 : 0);
