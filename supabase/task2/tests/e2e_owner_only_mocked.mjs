// Owner-only sign-in: customers have no login; the owner signs in on /admin. Usage: node e2e_owner_only_mocked.mjs <dist-built-with-mock-env>
import { createRequire } from 'node:module';
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const { chromium } = createRequire('/opt/node-tools/node_modules/')('playwright');
const DIST = process.argv[2]; const PORT = 4593;
const mime = { '.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.json':'application/json' };
const srv = http.createServer((q, r) => { let f = path.join(DIST, q.url.split('?')[0]); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(DIST, 'index.html'); r.writeHead(200, { 'content-type': mime[path.extname(f)] || 'text/html' }); r.end(fs.readFileSync(f)); }).listen(PORT);
const BASE = `http://localhost:${PORT}`;
const cors = { 'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*' };
let pass = 0, fail = 0; const ok = (n, c) => { (c ? pass++ : fail++); console.log((c ? 'PASS ' : 'FAIL ') + n); };
const browser = await chromium.launch();
async function newPage(w = 1440, h = 900) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h } }); const page = await ctx.newPage();
  const seen = []; page.seen = seen;
  page.on('pageerror', (e) => console.log('  pageerror', e.message));
  await page.route('https://mock.supabase.co/**', async (route) => {
    const req = route.request(); const url = new URL(req.url()); const p = url.pathname;
    seen.push(p);
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
    const reply = (status, body) => route.fulfill({ status, headers: { ...cors, 'content-type': 'application/json' }, body: JSON.stringify(body) });
    if (p === '/auth/v1/recover') return reply(200, {});
    if (p === '/auth/v1/token') return reply(400, { code: 400, error_code: 'invalid_credentials', msg: 'Invalid login credentials' });
    if (p.startsWith('/rest/v1/')) return reply(200, []);
    return reply(200, {});
  });
  return page;
}
const done = (page) => page.context().close();

{ const page = await newPage(); await page.goto(BASE + '/'); await page.waitForSelector('[data-testid="landing-hero"]');
  const body = await page.locator('body').innerText();
  ok('header has no Log in / Sign up for customers', !/log in|sign up|my account/i.test(await page.locator('header').innerText()));
  ok('header keeps a small Owner login link', (await page.locator('header a[href="/admin"]').count()) >= 1);
  ok('footer has Owner login', /owner login/i.test(await page.locator('footer').innerText()));
  ok('no Google sign-in button anywhere on home', (await page.locator('[data-testid="google-signin"]').count()) === 0 && !/continue with google/i.test(body));
  await done(page); }
{ const page = await newPage(390, 800); await page.goto(BASE + '/'); await page.waitForSelector('header');
  await page.getByRole('button', { name: /menu/i }).first().click().catch(() => {}); await page.waitForTimeout(300);
  ok('mobile menu has no customer login/sign-up links', (await page.locator('a[href="/login"], a[href="/signup"], a[href="/account"]').count()) === 0);
  await done(page); }
for (const gone of ['/login', '/signup', '/account', '/canva/done', '/canva/callback']) {
  const page = await newPage(); await page.goto(BASE + gone); await page.waitForSelector('text=Page not found');
  ok(`${gone} no longer exists`, true); await done(page);
}
{ const page = await newPage(); await page.goto(BASE + '/quote'); await page.waitForSelector('form[aria-label="Request a quote"]');
  ok('quote form opens with no login or wall', (await page.locator('[data-testid="account-wall"]').count()) === 0);
  await done(page); }
{ const page = await newPage(); await page.goto(BASE + '/services/wedding-invitations/hindu-wedding-invitations'); await page.waitForSelector('[data-testid="design-in-canva"]');
  ok('service page has Edit in Canva with no login', /edit in canva/i.test(await page.locator('[data-testid="design-in-canva"]').innerText()));
  const before = page.seen.length;
  await page.locator('[data-testid="design-in-canva"]').click(); await page.waitForSelector('[data-testid="canva-guide"]');
  ok('guide shows the exact Canva size for this service', /1050 × 1500 px/.test(await page.locator('[data-testid="canva-size"]').innerText()));
  ok('guide offers Open Canva in a new tab', (await page.locator('[data-testid="canva-guide"] a[href="https://www.canva.com/"][target="_blank"]').count()) === 1);
  ok('opening the guide asks nothing from Supabase (no account, nothing stored)', page.seen.length === before);
  await page.locator('[data-testid="canva-guide"] a[href^="/quote?service="]').click(); await page.waitForSelector('form[aria-label="Request a quote"]');
  ok('continue goes to the enquiry form with the service chosen', /service=hindu-wedding-invitations/.test(page.url()));
  await done(page); }
{ const page = await newPage(); await page.goto(BASE + '/business/restaurant'); await page.waitForSelector('[data-testid="business-graphics"]');
  ok('business graphics offer Edit in Canva', (await page.locator('[data-testid="business-graphics"] [data-testid="design-in-canva"]').count()) >= 1);
  await done(page); }
{ const page = await newPage(); await page.goto(BASE + '/admin'); await page.waitForSelector('[data-testid="admin-login-form"]');
  ok('admin shows the owner login form', /owner login/i.test(await page.locator('h1').innerText()));
  ok('admin form no longer links to a customer login', (await page.locator('a[href="/login"]').count()) === 0);
  await page.fill('input[name="email"]', 'owner@example.com'); await page.fill('input[name="password"]', 'wrong-password1');
  await page.getByRole('button', { name: 'Sign in' }).click(); await page.waitForSelector('[role="alert"]');
  ok('wrong owner password shows a friendly error', /incorrect|invalid|password/i.test(await page.locator('[role="alert"]').first().innerText()));
  await page.getByRole('link', { name: /forgot password/i }).click(); await page.waitForSelector('input[type="email"]');
  ok('forgot-password page is reachable from the owner login', /\/forgot-password/.test(page.url()));
  await page.fill('input[type="email"]', 'owner@example.com'); await page.getByRole('button', { name: /send reset link/i }).click();
  await page.waitForSelector('text=reset link is on its way');
  ok('reset email request is sent to Supabase', page.seen.includes('/auth/v1/recover'));
  await done(page); }
{ const page = await newPage(); await page.goto(BASE + '/'); await page.waitForSelector('[data-testid="category-list"]');
  ok('home lists every category as a row with tag chips', (await page.locator('[data-testid="category-list"] a.nv-row').count()) === 7 && (await page.locator('[data-testid="category-list"] .nv-chip').count()) >= 14);
  await page.locator('[data-testid="studio-numbers"]').scrollIntoViewIfNeeded(); await page.waitForTimeout(2200);
  ok('studio numbers count up to the real totals (88 services)', /88/.test(await page.locator('[data-testid="studio-numbers"]').innerText()));
  ok('page keeps the original light colours and the footer has the giant wordmark', (await page.evaluate(() => getComputedStyle(document.querySelector('.site-3d')).backgroundColor)) === 'rgb(251, 250, 248)' && (await page.locator('[data-testid="footer-wordmark"]').count()) === 1);
  await done(page); }
console.log(`--- PASS: ${pass}  FAIL: ${fail}`); await browser.close(); srv.close(); process.exit(fail ? 1 : 0);
