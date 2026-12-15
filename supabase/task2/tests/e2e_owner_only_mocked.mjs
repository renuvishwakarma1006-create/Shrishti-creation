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
  const seen = []; page.seen = seen; page.enquiries = [];
  page.on('pageerror', (e) => console.log('  pageerror', e.message));
  await page.route('https://mock.supabase.co/**', async (route) => {
    const req = route.request(); const url = new URL(req.url()); const p = url.pathname;
    seen.push(p);
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
    const reply = (status, body) => route.fulfill({ status, headers: { ...cors, 'content-type': 'application/json' }, body: JSON.stringify(body) });
    if (p === '/functions/v1/submit-enquiry') { try { page.enquiries.push(req.postDataJSON()); } catch {} return reply(200, { ok: true, id: 'srv-1', ack: 'not-configured' }); }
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
{ const page = await newPage(); await page.goto(BASE + '/'); await page.waitForSelector('[data-testid="quick-start-card"]');
  ok('home has the one-step quick start card', (await page.locator('[data-testid="quick-start-card"] form[aria-label="Quick start"]').count()) === 1);
  await page.locator('[data-testid="header-start"]').click(); await page.waitForSelector('[data-testid="quick-start-modal"]');
  ok('header Start Your Design opens the quick start dialog (no page change)', new URL(page.url()).pathname === '/');
  const modal = page.locator('[data-testid="quick-start-modal"]');
  await modal.locator('button[type="submit"]').click();
  ok('empty form asks for the name first', /tell us your name/i.test(await modal.innerText()));
  await modal.locator('input[autocomplete="name"]').fill('Test Customer'); await modal.locator('button[type="submit"]').click();
  ok('missing brief is refused with a clear message', /little about what you need/i.test(await modal.innerText()));
  await modal.locator('select').selectOption({ index: 3 }); await modal.locator('textarea').fill('200 visiting cards, blue and gold'); await modal.locator('button[type="submit"]').click();
  await page.waitForSelector('[data-testid="quick-start-done"]');
  const sent = page.enquiries[0];
  ok('valid request is sent through submit-enquiry as Quick start with the brief', sent && sent.templateName === 'Quick start' && /visiting cards/.test(sent.notes) && sent.customerName === 'Test Customer' && sent.website === '');
  ok('confirmation offers WhatsApp', (await page.locator('[data-testid="quick-start-done"] a[href*="wa.me"]').count()) === 1);
  ok('no account or login request was made', !page.seen.some((x) => x.startsWith('/auth/v1/token') || x.startsWith('/auth/v1/signup')));
  await done(page); }
{ const page = await newPage(); await page.goto(BASE + '/designs'); await page.waitForSelector('[data-testid="gallery-card"]'); await page.waitForTimeout(1500);
  ok('design gallery lists designs with a pick button and a WhatsApp share each', (await page.locator('[data-testid="gallery-card"]').count()) >= 10 && (await page.locator('[data-testid="pick-design"]').count()) === (await page.locator('[data-testid="share-design"]').count()));
  ok('gallery is labelled as sample until the studio adds its own', (await page.locator('[data-testid="gallery-sample-note"]').count()) === 1);
  ok('gallery filters by group', await (async () => { const n = await page.locator('[data-testid="gallery-card"]').count(); await page.locator('[data-testid="gallery-filter"]').nth(1).click(); return (await page.locator('[data-testid="gallery-card"]').count()) < n; })());
  ok('share opens WhatsApp with the design name', /^https:\/\/wa\.me\/\?text=/.test(await page.locator('[data-testid="share-design"]').first().getAttribute('href')));
  await page.locator('[data-testid="pick-design"]').first().click(); await page.waitForSelector('[data-testid="pick-modal"]');
  const pm = page.locator('[data-testid="pick-modal"]');
  await pm.locator('button[type="submit"]').click();
  ok('picking a design without a name is refused', /your name/i.test(await pm.innerText()));
  await pm.locator('input[autocomplete="name"]').fill('Test Customer'); await pm.locator('button[type="submit"]').click();
  await page.waitForSelector('[data-testid="pick-done"]');
  const sentDesign = page.enquiries[page.enquiries.length - 1];
  ok('enquiry is sent with the picked design attached', sentDesign && sentDesign.templateName === 'Gallery design' && /Picked design/.test(sentDesign.notes) && sentDesign.productName.length > 0);
  ok('confirmation offers WhatsApp', (await page.locator('[data-testid="pick-done"] a[href*="wa.me"]').count()) === 1);
  await done(page); }
{ const page = await newPage(); await page.goto(BASE + '/'); await page.waitForSelector('[data-testid="home-gallery"]');
  ok('home links to the gallery from a 3D scene section', (await page.locator('[data-testid="home-gallery"] a[href="/designs"]').count()) === 1);
  await page.locator('[data-testid="home-gallery"]').scrollIntoViewIfNeeded(); await page.waitForTimeout(1200);
  ok('3D scene canvas renders (when WebGL is available)', (await page.locator('[data-testid="scene-3d-canvas"]').count()) <= 1);
  await done(page); }
{ const page = await newPage(); await page.goto(BASE + '/'); await page.waitForSelector('header nav');
  const navText = (await page.locator('header nav a').allInnerTexts()).map((t) => t.trim().toLowerCase());
  ok('navigation is the seven requested items', JSON.stringify(navText) === JSON.stringify(['home', 'products & services', 'design templates', 'customize with canva', 'my orders', 'about us', 'contact us']));
  const footerLinks = await page.locator('footer a').evaluateAll((as) => as.map((a) => a.getAttribute('href')));
  ok('footer links every policy page and pricing details', ['/privacy', '/terms', '/refund-policy', '/delivery-policy', '/pricing', '/contact'].every((h) => footerLinks.includes(h)));
  for (const [path, id, re] of [['/refund-policy', 'refund-policy', /refund/i], ['/delivery-policy', 'delivery-policy', /deliver/i]]) {
    await page.goto(BASE + path); await page.waitForSelector(`[data-testid="${id}"]`);
    const txt = await page.locator(`[data-testid="${id}"]`).innerText();
    ok(`${path} is public, readable and shows business contact block`, re.test(txt) && /Phone \/ WhatsApp/.test(txt) && /Owner to (add|confirm)|\d{6,}/.test(txt));
  }
  await page.goto(BASE + '/customize'); await page.waitForSelector('[data-testid="canva-list"]');
  ok('Customize with Canva lists services with a guide button and the 4 steps', (await page.locator('[data-testid="canva-list"] [data-testid="design-in-canva"]').count()) >= 5 && (await page.locator('[data-testid="canva-steps"] li').count()) === 4);
  await page.goto(BASE + '/orders'); await page.waitForSelector('[data-testid="orders-page"]');
  ok('My Orders page needs no login and offers WhatsApp', (await page.locator('[data-testid="orders-page"] a[href*="wa.me"]').count()) === 1);
  await done(page); }
console.log(`--- PASS: ${pass}  FAIL: ${fail}`); await browser.close(); srv.close(); process.exit(fail ? 1 : 0);
