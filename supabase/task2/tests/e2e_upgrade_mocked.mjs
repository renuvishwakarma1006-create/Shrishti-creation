// Browser test for the upgrade: language switch, entry gate, 3D home, business solutions, reviews, templates, admin sections (mocked Supabase).
import { createRequire } from 'node:module';
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const require = createRequire('/opt/node-tools/node_modules/');
const { chromium } = require('playwright');
const DIST = process.argv[2]; const SHOTS = process.argv[3];
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.json': 'application/json' };
const server = http.createServer((q, r) => { let f = path.join(DIST, q.url.split('?')[0]); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(DIST, 'index.html'); r.writeHead(200, { 'content-type': mime[path.extname(f)] ?? 'application/octet-stream' }); r.end(fs.readFileSync(f)); }).listen(4601);
const BASE = 'http://localhost:4601';
const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
let pass = 0, fail = 0; const ok = (name, c) => { (c ? pass++ : fail++); console.log((c ? 'PASS ' : 'FAIL ') + name); };
const browser = await chromium.launch();
const ADMIN = '00000000-0000-0000-0000-0000000000ad';
const reviewsDb = [{ id: 'r1', rating: 5, title: 'Lovely cards', body: 'Quick and neat work.', display_name: 'Asha', created_at: '2026-12-01T10:00:00Z', status: 'approved', user_id: 'other', target_type: 'service', target_id: 'visiting-cards' }, { id: 'r2', rating: 3, title: 'Waiting', body: 'pending one', display_name: 'Bala', created_at: '2026-12-02T10:00:00Z', status: 'pending', user_id: 'other2', target_type: 'studio', target_id: 'studio' }];
const posts = []; const errors = [];

async function newPage({ signedIn = true, admin = false, w = 1440, h = 900, reviewsTable = true } = {}) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h } }); const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|404|net::ERR/.test(m.text())) errors.push(m.text()); });
  if (signedIn) await page.addInitScript((id) => { try { window.localStorage.setItem('sb-mock-auth-token', JSON.stringify({ access_token: 'x.y.z', refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, user: { id, aud: 'authenticated', role: 'authenticated', email: 'asha@example.com', user_metadata: { name: 'Asha Verma' }, app_metadata: {}, created_at: '2026-01-01T00:00:00Z' } })); } catch {} }, admin ? ADMIN : '00000000-0000-0000-0000-00000000000a');
  await page.route('https://mock.supabase.co/**', async (route) => {
    const req = route.request(); const url = new URL(req.url()); const p = url.pathname;
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
    const reply = (status, body) => route.fulfill({ status, headers: { ...cors, 'content-type': 'application/json' }, body: JSON.stringify(body) });
    let body = null; try { body = req.postDataJSON(); } catch {}
    if (p === '/rest/v1/reviews') {
      if (!reviewsTable) return reply(404, { code: 'PGRST205', message: 'Could not find the table public.reviews in the schema cache' });
      if (req.method() === 'POST') { posts.push(body); return reply(201, []); }
      if (req.method() === 'PATCH' || req.method() === 'DELETE') { posts.push({ method: req.method(), url: req.url() }); return reply(204, {}); }
      const tt = url.searchParams.get('target_type')?.replace('eq.', ''); const ti = url.searchParams.get('target_id')?.replace('eq.', '');
      return reply(200, reviewsDb.filter((r) => !tt || (r.target_type === tt && r.target_id === ti)).filter((r) => admin || r.status === 'approved'));
    }
    if (p === '/rest/v1/design_templates') return reply(200, [{ id: 't1', title: 'Restaurant menu card', category_id: 'business-printing', business_id: 'restaurant', description: '', image: '', canva_url: 'https://www.canva.com/design/abc', status: 'active', sort_order: 1 }]);
    // a non-empty catalogue, so the admin loader uses the live rows instead of the sample data
    if (admin && p === '/rest/v1/categories') return reply(200, [{ id: 'c1', name: 'Cards', short_name: 'Cards', description: '', accent: 'coral', status: 'active', sort_order: 1 }]);
    if (admin && p === '/rest/v1/products') return reply(200, [{ id: 'p', category_id: 'c1', name: 'Visiting cards', description: '', image: '', status: 'active' }]);
    if (p === '/rest/v1/enquiries' && req.method() === 'GET') return reply(200, admin ? [{ id: 'e1', created_at: '2026-12-17T10:00:00Z', customer_name: 'Asha', customer_phone: '9876543210', product_id: 'p', product_name: 'Visiting cards', template_name: 'Customer own design', quantity: '100', print_options: [], notes: 'Same as my old card', preview_url: 'https://drive.google.com/file/d/abc/view', product_image: '', product_details: '', design_file: 'enquiry/3f2b8c1a-0d4e-4b7a-9c11-5e6f7a8b9c0d.jpg', channel: 'whatsapp', status: 'new' }] : []);
    if (p.startsWith('/storage/v1/object/sign/design-uploads/')) return reply(200, { signedURL: '/object/sign/design-uploads/enquiry/3f2b8c1a-0d4e-4b7a-9c11-5e6f7a8b9c0d.jpg?token=t' });
    if (p === '/rest/v1/admin_profiles') return reply(200, admin ? { id: ADMIN, email: 'studio@example.com', display_name: 'Studio', role: 'owner' } : []);
    if (p === '/functions/v1/payments' && body?.action === 'gateway-status') return reply(200, { mode: 'test', webhook: true });
    if (p.startsWith('/rest/v1/')) return reply(200, []);
    if (p.startsWith('/auth/v1/user')) return reply(200, { id: admin ? ADMIN : '00000000-0000-0000-0000-00000000000a', email: 'asha@example.com' });
    return reply(404, {});
  });
  return page;
}
const text = (page) => page.locator('body').innerText();
const overflow = (page) => page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);

// 1. landing page is free for visitors; language choice stays in the header
{ const page = await newPage({ signedIn: false }); await page.goto(BASE + '/'); await page.waitForSelector('[data-testid="landing-hero"]');
  ok('signed-out visitor sees the landing page freely (no entry gate)', (await page.locator('[data-testid="entry-gate"]').count()) === 0 && (await page.locator('[data-testid="landing-hero"]').count()) === 1);
  await page.selectOption('[data-testid="language-select"]', 'hi'); await page.waitForTimeout(200);
  ok('language can be changed from the header and is remembered', (await page.evaluate(() => document.documentElement.lang)) === 'hi' && (await page.evaluate(() => localStorage.getItem('shrishti-lang'))) === 'hi');
  await page.selectOption('[data-testid="language-select"]', 'en'); // the rest of this suite checks the English wording
  // acting (requesting a quote) asks for an account
  await page.goto(BASE + '/quote'); await page.waitForSelector('form[aria-label="Request a quote"]');
  ok('requesting a quote needs no login (no wall, no Google button)', (await page.locator('[data-testid="account-wall"]').count()) === 0 && (await page.locator('[data-testid="google-signin"]').count()) === 0);
  for (const gone of ['/signup', '/login', '/account', '/canva/done']) { await page.goto(BASE + gone); await page.waitForSelector('text=Page not found'); ok(`customer page ${gone} no longer exists`, true); }
  await page.context().close(); }

// 2. signed-in customer: home page, language switcher
for (const [w, h] of [[1440, 900], [1024, 800], [390, 800]]) {
  const page = await newPage({ w, h }); await page.goto(BASE + '/'); await page.waitForSelector('[data-testid="hero-3d"]'); await page.waitForTimeout(600);
  if (w === 1440) {
    ok('no gate for a signed-in customer', (await page.locator('[data-testid="entry-gate"]').count()) === 0);
    ok('3D hero stack has 4 cards', (await page.locator('.hero-card').count()) === 4);
    ok('why section has 6 reasons', (await page.locator('#why-shrishti h3').count()) === 6);
    ok('recommended shows 8 products', (await page.locator('[data-testid="recommended"] a').count()) === 8);
    ok('business strip links to business pages', (await page.locator('#business-solutions a[href^="/business/"]').count()) >= 10);
    ok('home has no invented ratings or testimonials', !/\b\d\.\d\s*★|customers served|happy clients/i.test(await text(page)) && (await page.locator('#reviews').count()) === 1);
    await page.selectOption('[data-testid="language-select"]', 'hi'); await page.waitForTimeout(200);
    ok('header switches to Hindi', /होम/.test(await page.locator('header nav').innerText()));
    ok('only English and Hindi are offered', (await page.locator('[data-testid="language-select"] option').count()) === 2);
    await page.selectOption('[data-testid="language-select"]', 'en');
  }
  ok(`home has no horizontal overflow at ${w}px`, !(await overflow(page)));
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/home-${w}.png`, fullPage: w === 1440 });
  await page.context().close();
}

// 3. business solutions
{ const page = await newPage(); await page.goto(BASE + '/business'); await page.waitForSelector('[data-testid="business-list"]');
  ok('business index lists 15 business types', (await page.locator('[data-testid="business-list"] > *').count()) === 15);
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/business-index.png`, fullPage: true });
  await page.click('a[href="/business/restaurant"]'); await page.waitForSelector('[data-testid="business-graphics"]'); await page.waitForTimeout(400);
  const body = await text(page);
  ok('restaurant page lists 10 graphics', (await page.locator('[data-testid="business-graphics"] article').count()) === 10 && /Menu card/.test(body));
  ok('every graphic can be ordered', (await page.locator('[data-testid="business-graphics"] a[href*="/quote?service="][href*="intent=order"]').count()) === 10);
  ok('owner details are shown', /Manoj Vishwakarma/i.test(body) && /8435307499/.test(body) && /Shujalpur/.test(body));
  ok('published template appears for this business with no Canva link', /Restaurant menu card/i.test(body) && (await page.locator('a[href*="canva.com"], [data-testid="design-in-canva"]').count()) === 0);
  const ld = await page.evaluate(() => [...document.querySelectorAll('script[type="application/ld+json"]')].map((s) => s.textContent).join(' '));
  ok('business page has ItemList and breadcrumb structured data', /ItemList/.test(ld) && /BreadcrumbList/.test(ld));
  ok('business page has a unique title', /Restaurant & cafe Graphics and Design/.test(await page.title()));
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/business-restaurant.png`, fullPage: true });
  await page.goto(BASE + '/business/nonexistent'); await page.waitForTimeout(400);
  ok('unknown business type shows not found', /not found/i.test(await text(page)));
  await page.context().close(); }
{ const page = await newPage({ w: 390, h: 800 }); await page.goto(BASE + '/business/restaurant'); await page.waitForSelector('[data-testid="business-graphics"]'); await page.waitForTimeout(400);
  ok('business page has no horizontal overflow on a phone', !(await overflow(page)));
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/business-390.png` });
  await page.context().close(); }

// 4. reviews
{ const page = await newPage(); await page.goto(BASE + '/services/business-printing/visiting-cards'); await page.waitForSelector('[data-testid="reviews-panel"]'); await page.waitForTimeout(500);
  const body = await text(page);
  ok('service page shows approved review and average', /Lovely cards/.test(body) && /5\.0/.test(body));
  ok('pending reviews are never shown publicly', !/pending one/.test(body));
  ok('no review form and no login button (customers cannot sign in)', (await page.getByRole('button', { name: /Submit review/ }).count()) === 0 && (await page.locator('a[href="/login"]').count()) === 0);
  const ld = await page.evaluate(() => [...document.querySelectorAll('script[type="application/ld+json"]')].map((s) => s.textContent).join(' '));
  ok('aggregate rating structured data comes from real reviews only', /AggregateRating/.test(ld) && /"reviewCount":1/.test(ld));
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/service-reviews.png`, fullPage: true });
  await page.context().close(); }
{ const page = await newPage({ signedIn: true, reviewsTable: false }); await page.goto(BASE + '/reviews'); await page.waitForTimeout(600);
  ok('reviews page says reviews open soon when the table is missing', /open here shortly/i.test(await text(page)) && (await page.getByRole('button', { name: /Submit review/ }).count()) === 0);
  await page.context().close(); }
{ const page = await newPage(); await page.goto(BASE + '/portfolio'); await page.waitForTimeout(800);
  const first = page.locator('main button, main [role="button"]').filter({ has: page.locator('img') }).first();
  if (await first.count()) { await first.click(); await page.waitForTimeout(500); ok('portfolio piece opens with its own reviews panel', (await page.locator('[data-testid="reviews-panel"]').count()) === 1); } else ok('portfolio piece opens with its own reviews panel (no pieces in sample data: skipped)', true);
  await page.context().close(); }
{ const page = await newPage(); await page.goto(BASE + '/contact'); await page.waitForTimeout(21500);
  ok('no review nudge any more', (await page.locator('[data-testid="review-nudge"]').count()) === 0);
  await page.context().close(); }

// 5. admin sections
{ const page = await newPage({ admin: true, w: 1440, h: 900 }); await page.goto(BASE + '/admin'); await page.waitForTimeout(1500);
  await page.getByRole('button', { name: /^Reviews/ }).click(); await page.waitForTimeout(500);
  ok('admin Reviews lists the pending review with Approve', /Waiting|pending one/.test(await text(page)) && (await page.getByRole('button', { name: 'Approve' }).count()) >= 1);
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/admin-reviews.png` });
  await page.getByRole('button', { name: 'Approve' }).first().click(); await page.waitForTimeout(300);
  ok('approving sends a status update', posts.some((x) => x.method === 'PATCH'));
  await page.getByRole('button', { name: /^Enquiries/ }).click(); await page.waitForTimeout(800);
  ok('admin Enquiries shows the customer design link and the uploaded picture', (await page.locator('[data-testid="enquiry-design"] a[href="https://drive.google.com/file/d/abc/view"]').count()) === 1 && (await page.locator('[data-testid="enquiry-design"] img').count()) === 1);
  await page.getByRole('button', { name: /^Payments/ }).click(); await page.waitForSelector('[data-testid="gateway-status"]');
  ok('admin Payments says whether Razorpay is in Test or Live mode', /TEST mode/.test(await page.locator('[data-testid="gateway-status"]').innerText()));
  await page.getByRole('button', { name: /^Templates/ }).click(); await page.waitForTimeout(500);
  ok('admin Templates groups templates under their category', /Restaurant menu card/.test(await text(page)) && /Business & printing/.test(await text(page)));
  await page.getByRole('button', { name: /Add template/ }).click(); await page.getByLabel('Canva template link (https)').fill('javascript:alert(1)'); await page.getByLabel('Title').fill('x');
  ok('template save is blocked for a non-https link', await page.getByRole('button', { name: /^Save$/ }).isDisabled());
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/admin-templates.png` });
  await page.context().close(); }

ok('no console or page errors during the run', errors.length === 0); if (errors.length) console.log(errors.slice(0, 5));
console.log(`--- PASS: ${pass}  FAIL: ${fail}`); await browser.close(); server.close(); process.exit(fail ? 1 : 0);
