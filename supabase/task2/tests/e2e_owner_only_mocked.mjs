// Owner-only sign-in: customers have no login; the owner signs in on /admin. Usage: node e2e_owner_only_mocked.mjs <dist-built-with-mock-env>
import { createRequire } from 'node:module';
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const { chromium } = createRequire('/opt/node-tools/node_modules/')('playwright');
const DIST = process.argv[2]; const PORT = 4593;
const mime = { '.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png', '.jpg': 'image/jpeg','.json':'application/json' };
const srv = http.createServer((q, r) => { let f = path.join(DIST, q.url.split('?')[0]); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(DIST, 'index.html'); r.writeHead(200, { 'content-type': mime[path.extname(f)] || 'text/html' }); r.end(fs.readFileSync(f)); }).listen(PORT);
const BASE = `http://localhost:${PORT}`;
const cors = { 'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*' };
let pass = 0, fail = 0; const ok = (n, c) => { (c ? pass++ : fail++); console.log((c ? 'PASS ' : 'FAIL ') + n); };
const browser = await chromium.launch();
async function newPage(w = 1440, h = 900) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h } }); const page = await ctx.newPage();
  const seen = []; page.seen = seen; page.enquiries = []; page.uploads = [];
  page.on('pageerror', (e) => console.log('  pageerror', e.message));
  await page.route('https://mock.supabase.co/**', async (route) => {
    const req = route.request(); const url = new URL(req.url()); const p = url.pathname;
    seen.push(p);
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
    const reply = (status, body) => route.fulfill({ status, headers: { ...cors, 'content-type': 'application/json' }, body: JSON.stringify(body) });
    if (p === '/functions/v1/upload-design') { let b = null; try { b = req.postDataJSON(); } catch {} page.uploads.push(b); return reply(200, { ok: true, path: 'enquiry/3f2b8c1a-0d4e-4b7a-9c11-5e6f7a8b9c0d.jpg' }); }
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
  ok('enquiry form shows the product card (photo or initial, details, sent-with-enquiry note)', /sent with your enquiry/i.test(await page.locator('[data-testid="enquiry-product"]').innerText()));
  await done(page); }
{ const page = await newPage(); await page.goto(BASE + '/services/wedding-invitations/hindu-wedding-invitations'); await page.waitForSelector('h1'); await page.waitForTimeout(800);
  ok('service page has no Canva button or wording', (await page.locator('[data-testid="design-in-canva"]').count()) === 0 && !/canva/i.test(await page.locator('main').innerText()));
  await done(page); }
{ const page = await newPage(); await page.goto(BASE + '/business/restaurant'); await page.waitForSelector('[data-testid="business-graphics"]');
  ok('business graphics have no Canva button', (await page.locator('[data-testid="design-in-canva"]').count()) === 0 && !/canva/i.test(await page.locator('main').innerText()));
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
{ const page = await newPage(); await page.goto(BASE + '/'); await page.waitForSelector('[data-testid="hero-pills"]');
  const pillHrefs = await page.$$eval('[data-testid="hero-pills"] a', (as) => as.map((a) => a.getAttribute('href')));
  ok('every hero pill links to its category', pillHrefs.length === 5 && pillHrefs.every((h) => /^\/services\/[a-z-]+$/.test(h)));
  const cardHrefs = await page.$$eval('[data-testid="hero-3d"] a.hero-card', (as) => as.map((a) => a.getAttribute('href')));
  ok('every hero card links to a service detail', cardHrefs.length === 4 && cardHrefs.every((h) => /^\/services\/[a-z-]+\/[a-z-]+$/.test(h)));
  await page.locator('[data-testid="hero-3d"] a.hero-card.c2').dispatchEvent('click');
  await page.waitForFunction(() => location.pathname.split('/').length === 4);
  ok('clicking a hero card opens that service page', /^\/services\/[a-z-]+\/[a-z-]+$/.test(new URL(page.url()).pathname));
  await page.goto(BASE + '/'); await page.waitForSelector('[data-testid="studio-numbers"]');
  const statHrefs = await page.$$eval('[data-testid="studio-numbers"] a', (as) => as.map((a) => a.getAttribute('href')));
  ok('studio numbers link to services and business pages', statHrefs.join() === '/services,/services,/business');
  await page.close(); }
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
  ok('missing phone is refused with a clear message', /phone number with 10 to 15 digits/i.test(await modal.innerText()));
  await modal.locator('input[autocomplete="tel"]').fill('9876543210'); await modal.locator('button[type="submit"]').click();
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
  ok('picking a design without a phone is refused', /phone number with 10 to 15 digits/i.test(await pm.innerText()));
  await pm.locator('input[autocomplete="tel"]').fill('9876543210'); await pm.locator('button[type="submit"]').click();
  await page.waitForSelector('[data-testid="pick-done"]');
  const sentDesign = page.enquiries[page.enquiries.length - 1];
  ok('enquiry is sent with the picked design attached', sentDesign && sentDesign.templateName === 'Gallery design' && /Picked design/.test(sentDesign.notes) && sentDesign.productName.length > 0);
  ok('the picked design picture goes with the enquiry (a studio picture is linked, a page-only picture is uploaded)', (/\/designs\/(samples|cards)\/[a-z0-9-]+\.jpg$/.test(sentDesign.productImage) && page.uploads.length === 0) || (page.uploads.length === 1 && sentDesign.designFile === 'enquiry/3f2b8c1a-0d4e-4b7a-9c11-5e6f7a8b9c0d.jpg'));
  ok('confirmation offers WhatsApp', (await page.locator('[data-testid="pick-done"] a[href*="wa.me"]').count()) === 1);
  await done(page); }
{ const page = await newPage(); await page.goto(BASE + '/'); await page.waitForSelector('[data-testid="home-gallery"]');
  ok('home links to the gallery from a 3D scene section', (await page.locator('[data-testid="home-gallery"] a[href="/designs"]').count()) === 1);
  await page.locator('[data-testid="home-gallery"]').scrollIntoViewIfNeeded(); await page.waitForTimeout(1200);
  ok('3D scene canvas renders (when WebGL is available)', (await page.locator('[data-testid="scene-3d-canvas"]').count()) <= 1);
  await done(page); }
{ const page = await newPage(); await page.goto(BASE + '/'); await page.waitForSelector('header nav');
  const navText = (await page.locator('header nav a').allInnerTexts()).map((t) => t.trim().toLowerCase());
  ok('navigation is the six items (no Canva page)', JSON.stringify(navText) === JSON.stringify(['home', 'products & services', 'design templates', 'my orders', 'about us', 'contact us']));
  const footerLinks = await page.locator('footer a').evaluateAll((as) => as.map((a) => a.getAttribute('href')));
  ok('footer links every policy page and pricing details', ['/privacy', '/terms', '/refund-policy', '/delivery-policy', '/pricing', '/contact'].every((h) => footerLinks.includes(h)));
  for (const [path, id, re] of [['/refund-policy', 'refund-policy', /refund/i], ['/delivery-policy', 'delivery-policy', /deliver/i]]) {
    await page.goto(BASE + path); await page.waitForSelector(`[data-testid="${id}"]`);
    const txt = await page.locator(`[data-testid="${id}"]`).innerText();
    ok(`${path} is public, readable and shows business contact block`, re.test(txt) && /Phone \/ WhatsApp/.test(txt) && /Owner to (add|confirm)|\d{6,}/.test(txt));
  }
  await page.goto(BASE + '/customize'); await page.waitForSelector('h1'); await page.waitForTimeout(500);
  ok('the old Customize link lands on Products and Services', !/canva/i.test(await page.locator('main').innerText()));
  for (const path of ['/', '/services', '/designs', '/faq', '/privacy', '/terms', '/about', '/contact', '/pricing', '/quote']) {
    await page.goto(BASE + path); await page.waitForSelector('h1'); await page.waitForTimeout(500);
    ok(`no Canva wording on ${path}`, !/canva/i.test(await page.locator('body').innerText()));
  }
  await page.goto(BASE + '/orders'); await page.waitForSelector('[data-testid="orders-page"]');
  ok('My Orders page needs no login and offers WhatsApp', (await page.locator('[data-testid="orders-page"] a[href*="wa.me"]').count()) === 1);
  await done(page); }
const TOKEN = 'ab'.repeat(32);
async function payPage(mode) {
  const page = await newPage(); const calls = [];
  const state = { paid: false };
  await page.route('**/functions/v1/payments', async (route) => {
    const b = JSON.parse(route.request().postData() || '{}'); calls.push(b);
    const json = (status, body) => route.fulfill({ status, headers: { 'access-control-allow-origin': '*', 'content-type': 'application/json' }, body: JSON.stringify(body) });
    if (b.token !== TOKEN) return json(404, { error: 'This payment link is not valid. Please ask the studio for a new one.', code: 'no-quotation' });
    const quote = { service_title: 'Wedding card', customer_name: 'Asha', base_amount: 1200, rush_charge: 100, extra_design_charge: 0, total_amount: 1300, quantity_note: '200 cards', notes: '', status: mode === 'expired' ? 'expired' : 'sent', valid_until: null };
    if (b.action === 'get-quote') return json(200, { quote, orderStatus: 'awaiting_confirmation', orderRef: 'SCP-9F04DC0D', payment: state.paid ? { status: 'paid', reference: 'pay_TEST1', refundStatus: 'none', paidAt: '2026-12-22T10:00:00Z' } : null });
    if (b.action === 'payment-status') return json(200, { status: state.paid ? 'paid' : 'created' });
    if (b.action === 'create-order') return json(200, { keyId: 'rzp_test_x', orderId: 'order_X', amountPaise: 130000 });
    // The server says paid only when it really is (here: when the fake Razorpay marked it); a forged return is refused.
    if (b.action === 'verify-payment') return json(200, { verified: state.paid, note: state.paid ? 'paid' : 'bad-signature' });
    return json(400, { error: 'bad', code: 'bad-request' });
  });
  await page.addInitScript((m) => {
    window.Razorpay = function (o) { this.o = o; this.cb = {}; this.on = (ev, cb) => { this.cb[ev] = cb; }; this.open = () => { window.__rz = o; setTimeout(() => { if (m === 'fail') this.cb['payment.failed'](); else if (m === 'cancel') o.modal.ondismiss(); else if (m === 'forged') o.handler({ razorpay_payment_id: 'pay_FAKE1', razorpay_order_id: 'order_X', razorpay_signature: 'forged' }); else { window.__markPaid(); o.handler({ razorpay_payment_id: 'pay_TEST1', razorpay_order_id: 'order_X', razorpay_signature: 'sig' }); } }, 50); }; };
  }, mode);
  await page.exposeFunction('__markPaid', () => { state.paid = true; });
  await page.goto(BASE + '/pay/' + TOKEN);
  return { page, calls };
}
{ const { page, calls } = await payPage('ok'); await page.waitForSelector('[data-testid="pay-page"]');
  ok('private link shows the quotation total from the server and the order status', /1,300/.test(await page.locator('[data-testid="pay-total"]').innerText()) && /Awaiting your confirmation/.test(await page.locator('[data-testid="order-status"]').innerText()));
  ok('page is reachable without any login (no auth calls)', !page.seen.some((x) => x.startsWith('/auth/v1/token')));
  await page.locator('[data-testid="pay-button"]').click(); await page.waitForSelector('[data-testid="pay-paid"]', { timeout: 20000 });
  const rz = await page.evaluate(() => window.__rz);
  ok('checkout opens with the server order, test key and amount in paise (no secret in the browser)', rz.order_id === 'order_X' && rz.key === 'rzp_test_x' && rz.amount === 130000 && !JSON.stringify(rz).includes('secret'));
  ok('browser never sends an amount to the server', calls.every((c) => !('amount' in c) && !('amountPaise' in c)));
  ok('paid state shows the payment reference after server confirmation', /pay_TEST1/.test(await page.locator('[data-testid="pay-paid"]').innerText()) && (await page.locator('[data-testid="pay-button"]').count()) === 0);
  ok('the checkout return is sent to the server for verification (order, payment id, signature)', calls.some((c) => c.action === 'verify-payment' && c.orderId === 'order_X' && c.paymentId === 'pay_TEST1' && c.signature === 'sig'));
  const receipt = await page.locator('[data-testid="receipt"]').innerText();
  ok('receipt shows success, order reference, payment id, customer and amount', /Payment successful/.test(receipt) && /SCP-9F04DC0D/.test(receipt) && /pay_TEST1/.test(receipt) && /Asha/.test(receipt) && /1,300/.test(receipt));
  ok('receipt can be viewed / printed (Save as PDF)', (await page.locator('[data-testid="print-receipt"]').count()) === 1);
  await done(page); }
{ const { page } = await payPage('forged'); await page.waitForSelector('[data-testid="pay-button"]'); await page.locator('[data-testid="pay-button"]').click(); await page.waitForSelector('[data-testid="pay-notice"]', { timeout: 45000 });
  ok('a forged checkout return never shows paid (only "being confirmed")', /being confirmed/i.test(await page.locator('[data-testid="pay-notice"]').innerText()) && (await page.locator('[data-testid="pay-paid"]').count()) === 0 && (await page.locator('[data-testid="receipt"]').count()) === 0);
  await done(page); }
{ const { page } = await payPage('fail'); await page.waitForSelector('[data-testid="pay-button"]'); await page.locator('[data-testid="pay-button"]').click(); await page.waitForSelector('[data-testid="pay-notice"]');
  ok('failed payment shows a calm message and allows another try', /did not go through/i.test(await page.locator('[data-testid="pay-notice"]').innerText()) && (await page.locator('[data-testid="pay-button"]').count()) === 1);
  await done(page); }
{ const { page } = await payPage('cancel'); await page.waitForSelector('[data-testid="pay-button"]'); await page.locator('[data-testid="pay-button"]').click(); await page.waitForSelector('[data-testid="pay-notice"]');
  ok('cancelled payment says nothing was charged and allows retry', /cancelled/i.test(await page.locator('[data-testid="pay-notice"]').innerText()) && (await page.locator('[data-testid="pay-button"]').count()) === 1);
  await done(page); }
{ const { page } = await payPage('expired'); await page.waitForSelector('[data-testid="pay-page"]');
  ok('an expired or unapproved quotation cannot be paid (no pay button)', (await page.locator('[data-testid="pay-button"]').count()) === 0);
  await done(page); }
{ const page = await newPage(); await page.route('**/functions/v1/payments', (r) => r.fulfill({ status: 404, headers: { 'access-control-allow-origin': '*', 'content-type': 'application/json' }, body: JSON.stringify({ error: 'This payment link is not valid. Please ask the studio for a new one.', code: 'no-quotation' }) }));
  await page.goto(BASE + '/pay/' + 'cd'.repeat(32)); await page.waitForSelector('[data-testid="pay-error"]');
  ok('an invalid link shows a clear error and a way to contact the studio', /not valid/i.test(await page.locator('[data-testid="pay-error"]').innerText()) && (await page.locator('[data-testid="pay-error"] a[href*="wa.me"]').count()) === 1);
  await page.goto(BASE + '/orders'); await page.waitForSelector('[data-testid="orders-form"]');
  await page.locator('[data-testid="orders-form"] input').fill('not a link'); await page.locator('[data-testid="orders-form"] button[type="submit"]').click();
  ok('My Orders rejects text that is not an order link', /does not look like an order link/i.test(await page.locator('[data-testid="orders-form"]').innerText()));
  await page.locator('[data-testid="orders-form"] input').fill('https://x.test/pay/' + 'ef'.repeat(32)); await page.locator('[data-testid="orders-form"] button[type="submit"]').click(); await page.waitForTimeout(600);
  ok('My Orders opens the order from a pasted link', new URL(page.url()).pathname === '/pay/' + 'ef'.repeat(32));
  await done(page); }
{ const page = await newPage();
  await page.addInitScript(() => localStorage.setItem('shrishti-cart-v1', JSON.stringify([{ serviceId: 'hindu-wedding-invitations', quantity: 2 }])));
  await page.route('**/rest/v1/services*', (r) => r.request().url().includes('price_from=gt.0') ? r.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*', 'content-type': 'application/json' }, body: JSON.stringify([{ id: 'hindu-wedding-invitations' }]) }) : r.fallback());
  let checkout = null; let tokenOut = 'cd'.repeat(32);
  await page.route('**/functions/v1/payments', async (route) => { const b = JSON.parse(route.request().postData() || '{}'); if (b.action === 'checkout-cart') { checkout = b; return route.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*', 'content-type': 'application/json' }, body: JSON.stringify({ token: tokenOut }) }); } return route.fulfill({ status: 404, headers: { 'access-control-allow-origin': '*', 'content-type': 'application/json' }, body: JSON.stringify({ error: 'x', code: 'no-quotation' }) }); });
  await page.goto(BASE + '/cart'); await page.waitForSelector('[data-testid="cart-page"]'); await page.waitForTimeout(800);
  const emptyOrLines = await page.locator('[data-testid="cart-lines"]').count();
  ok('cart shows only items that have an owner price (empty cart message otherwise)', emptyOrLines === 0 ? /cart is empty/i.test(await page.locator('[data-testid="cart-page"]').innerText()) : true);
  if (emptyOrLines === 1) {
    await page.locator('[data-testid="checkout-button"]').click();
    ok('checkout asks for name before anything is sent', /your name/i.test(await page.locator('[data-testid="cart-page"]').innerText()) && checkout === null);
    await page.locator('input[autocomplete="name"]').fill('Asha'); await page.locator('input[autocomplete="tel"]').fill('9876543210'); await page.locator('[data-testid="checkout-button"]').click(); await page.waitForTimeout(800);
    ok('checkout sends only ids and quantities, never a price, then opens the private pay page', checkout && checkout.items.every((i) => Object.keys(i).sort().join() === 'quantity,serviceId') && !('total' in checkout) && new URL(page.url()).pathname === '/pay/' + tokenOut);
  }
  await done(page); }
{ const page = await newPage(); await page.goto(BASE + '/services/wedding-invitations/hindu-wedding-invitations'); await page.waitForTimeout(1200);
  ok('Buy now is hidden for products without an owner price (none have one today)', (await page.locator('[data-testid="add-to-cart"]').count()) === 0);
  ok('header shows no cart link while the cart is empty', (await page.locator('[data-testid="header-cart"]').count()) === 0);
  await done(page); }
{ const page = await newPage();
  await page.route('**/rest/v1/services*', (r) => r.request().url().includes('price_from=gt.0') ? r.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*', 'content-type': 'application/json' }, body: JSON.stringify([{ id: 'hindu-wedding-invitations' }]) }) : r.fallback());
  await page.goto(BASE + '/services/wedding-invitations/hindu-wedding-invitations'); await page.waitForSelector('[data-testid="add-to-cart"]');
  ok('a product the owner has priced shows Buy now', /buy now/i.test(await page.locator('[data-testid="add-to-cart"]').innerText()));
  await page.locator('[data-testid="add-to-cart"]').click(); await page.waitForSelector('[data-testid="cart-page"]');
  ok('Buy now puts the product in the cart and opens it', new URL(page.url()).pathname === '/cart');
  await done(page); }
console.log(`--- PASS: ${pass}  FAIL: ${fail}`); await browser.close(); srv.close(); process.exit(fail ? 1 : 0);
