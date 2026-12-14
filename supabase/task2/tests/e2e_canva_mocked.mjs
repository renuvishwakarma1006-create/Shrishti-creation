// Customer dashboard + Canva connection UI against MOCKED Supabase (auth, REST, the `canva` function). Usage: node e2e_canva_mocked.mjs <dist-built-with-mock-env>
// This proves the UI behaves correctly for each server answer. It does NOT prove the real Canva API works.
import { createRequire } from 'node:module';
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const { chromium } = createRequire('/opt/node-tools/node_modules/')('playwright');
const DIST = process.argv[2]; const PORT = 4593; const BASE = `http://localhost:${PORT}`;
const mime = { '.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.json':'application/json' };
http.createServer((q, r) => { let f = path.join(DIST, q.url.split('?')[0]); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(DIST, 'index.html'); r.writeHead(200, { 'content-type': mime[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(PORT);
const cors = { 'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*' };
let pass = 0, fail = 0; const ok = (n, c) => { (c ? pass++ : fail++); console.log((c ? 'PASS ' : 'FAIL ') + n); };

const USER = { id: '00000000-0000-4000-8000-0000000000aa', aud: 'authenticated', role: 'authenticated', email: 'asha@example.com', email_confirmed_at: '2026-01-01T00:00:00Z', app_metadata: { provider: 'email' }, user_metadata: { name: 'Asha' }, identities: [], created_at: '2026-01-01T00:00:00Z' };
const SESSION = { access_token: 'tok-1', token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, refresh_token: 'ref-1', user: USER };
const state = { canva: { configured: true, connected: false }, rest: 'pending', fnDown: false, designs: [{ canvaDesignId: 'DAF1', title: 'Wedding card', serviceId: '', editUrl: '', viewUrl: 'https://www.canva.com/design/DAF1/view', thumbnailUrl: '', exportUrl: '', notes: '', saved: false }], createError: null, payable: false, paid: false, payError: false, exportFail: false };
const calls = [];
const browser = await chromium.launch();

async function newPage() {
  const ctx = await browser.newContext(); const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('  pageerror', e.message));
  await page.addInitScript((s) => localStorage.setItem('sb-mock-auth-token', JSON.stringify(s)), SESSION);
  await ctx.route('https://www.canva.com/**', (route) => route.fulfill({ status: 200, contentType: 'text/html', body: '<h1>canva-authorize-page</h1>' }));
  await page.route('https://mock.supabase.co/**', async (route) => {
    const req = route.request(); const url = new URL(req.url()); const p = url.pathname;
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
    const reply = (status, body) => route.fulfill({ status, headers: { ...cors, 'content-type': 'application/json' }, body: JSON.stringify(body) });
    let body = null; try { body = req.postDataJSON(); } catch { /* none */ }
    calls.push({ m: req.method(), p, body, auth: req.headers()['authorization'] });
    if (p === '/auth/v1/user') return reply(200, USER);
    if (p === '/auth/v1/token') return reply(200, SESSION);
    if (p === '/functions/v1/canva') {
      if (state.fnDown) return reply(404, { error: 'NOT_FOUND' });
      switch (body.action) {
        case 'status': return reply(200, state.canva);
        case 'start': return reply(200, { authorizeUrl: 'https://www.canva.com/api/oauth/authorize?state=abc&client_id=cid' });
        case 'callback': if (body.state === 'bad') return reply(400, { error: 'This sign-in link is invalid or has expired. Please start the connection again.', code: 'bad-state' }); state.canva = { configured: true, connected: true, displayName: 'Asha' }; return reply(200, { connected: true, displayName: 'Asha' });
        case 'disconnect': state.canva = { configured: true, connected: false }; return reply(200, { connected: false });
        case 'list-designs': return state.canva.connected ? reply(200, { designs: state.designs }) : reply(401, { error: 'Canva is not connected.', code: 'reconnect-required' });
        case 'create-design': if (state.createError) return reply(state.createError.status, state.createError.body); return reply(200, { design: { canvaDesignId: 'DAF2', title: body.title, serviceId: body.serviceId, editUrl: 'https://www.canva.com/design/DAF2/edit', viewUrl: '', thumbnailUrl: '', exportUrl: '', notes: '' } });
        case 'export-start': return reply(200, { jobId: 'job1', status: 'in_progress' });
        case 'export-status': return state.exportFail ? reply(502, { error: 'x' }) : reply(200, { status: 'success', urls: ['https://export-download.canva.com/DAF5/design.png'] });
        case 'get-design': return reply(200, { design: { ...state.designs[0], editUrl: 'https://www.canva.com/design/DAF1/edit' } });
        default: return reply(400, { error: 'unknown' });
      }
    }
    if (p === '/rest/v1/orders' || p === '/rest/v1/enquiries') {
      if (state.rest === 'pending') return reply(404, { code: '42P01', message: 'relation "public.orders" does not exist' });
      return reply(200, p.endsWith('orders') ? [{ id: 'o1', service_title: 'Wedding card', status: 'awaiting_customer_approval', quantity: '500', amount: null, created_at: '2026-12-01T00:00:00Z' }] : [{ id: 'e1', product_name: 'Visiting card', status: 'quoted', quantity: '', created_at: '2026-12-02T00:00:00Z' }]);
    }
    if (state.rest === 'pending' && /^\/rest\/v1\/(quotations|order_status_history|canva_designs|customer_files)$/.test(p)) return reply(404, { code: '42P01', message: 'relation does not exist' });
    if (p === '/functions/v1/payments') return state.payError ? reply(409, { error: 'Approve the quotation first, then pay.', code: 'not-approved' }) : reply(200, { keyId: 'rzp_test_x', orderId: 'order_T1', amountPaise: 135000 });
    if (p === '/rest/v1/payments') return reply(200, state.paid ? [{ id: 'p1', status: 'paid' }] : []);
    if (p === '/rest/v1/quotations' && req.method() === 'GET' && url.search.includes('status=eq.approved')) return reply(200, state.payable ? [{ id: 'q1', service_title: 'Wedding card', total_amount: 1350, order_id: 'o1' }] : []);
    if (p === '/rest/v1/quotations' && req.method() === 'GET') return reply(200, [{ id: 'q1', service_title: 'Wedding card', total_amount: 1350, base_amount: 1000, rush_charge: 200, extra_design_charge: 150, quantity_note: '500 cards', notes: '', status: 'sent', valid_until: null, created_at: '2026-12-03T00:00:00Z' }]);
    if (p === '/rest/v1/rpc/respond_to_quotation') return reply(200, 'approved');
    if (p === '/rest/v1/order_status_history') return reply(200, [{ id: 'h1', order_id: 'o1', to_status: 'enquiry_received', created_at: '2026-12-01T00:00:00Z' }]);
    if (p === '/rest/v1/canva_designs') return reply(200, [{ id: 'd9', title: 'Diwali post', service_id: 'diwali-designs', edit_url: 'https://www.canva.com/design/D9/edit', view_url: '', export_url: '', created_at: '2026-12-04T00:00:00Z' }]);
    if (p === '/rest/v1/customer_files' && req.method() === 'GET') return reply(200, [{ id: 'f1', path: 'x/logo.png', name: 'logo.png', mime_type: 'image/png', size_bytes: 2048, created_at: '2026-12-04T00:00:00Z' }]);
    if (p === '/rest/v1/customer_files' && req.method() === 'POST') return reply(201, []);
    if (p.startsWith('/storage/v1/object/customer-uploads/')) return reply(200, { Key: 'ok' });
    if (p.startsWith('/rest/v1/')) return reply(200, []);
    return reply(404, {});
  });
  return page;
}
const text = async (page) => (await page.locator('body').innerText()).replace(/\s+/g, ' ');
const fnCalls = (a) => calls.filter((c) => c.p === '/functions/v1/canva' && c.body?.action === a);

// 1. not configured -> pending, honest, no connect button
{ state.canva = { configured: false, connected: false }; const page = await newPage();
  await page.goto(BASE + '/account?tab=canva'); await page.waitForSelector('[data-testid=canva-panel]'); await page.waitForSelector('[data-testid=canva-pending]');
  ok('not configured: shows Setup pending and explains the alternative', /setup pending/i.test(await text(page)) && (await page.locator('[data-testid=canva-pending] a[href="/quote"]').count()) === 1);
  ok('not configured: no connect button', (await page.getByRole('button', { name: /connect my canva/i }).count()) === 0);
  ok('requests carry the signed-in session token', fnCalls('status').every((c) => /^Bearer /.test(c.auth ?? '')));
  await page.context().close(); }

// 2. function not deployed -> same honest state, no error crash
{ state.fnDown = true; const page = await newPage();
  await page.goto(BASE + '/account?tab=canva'); await page.waitForSelector('[data-testid=canva-pending]');
  ok('function not deployed: shows pending (not a crash)', /not switched on/i.test(await text(page)));
  state.fnDown = false; await page.context().close(); }

// 3. configured but not connected -> connect starts the real authorize redirect
{ state.canva = { configured: true, connected: false }; const page = await newPage(); calls.length = 0;
  await page.goto(BASE + '/account?tab=canva'); await page.getByRole('button', { name: /connect my canva/i }).click();
  await page.waitForURL(/canva\.com\/api\/oauth\/authorize/, { timeout: 8000 });
  ok('connect redirects to the authorize URL returned by the server', page.url().includes('state=abc') && fnCalls('start').length === 1);
  await page.context().close(); }

// 4. callback page: success, bad state, denied, logged-out
{ state.canva = { configured: true, connected: false }; const page = await newPage(); calls.length = 0;
  await page.goto(BASE + '/canva/callback?code=CODE&state=good'); await page.waitForURL(/\/account\?canva=connected/, { timeout: 8000 });
  ok('callback with code+state is sent to the server and returns to the dashboard', fnCalls('callback')[0]?.body.code === 'CODE' && fnCalls('callback')[0]?.body.state === 'good');
  await page.waitForSelector('text=Connected as Asha');
  ok('dashboard shows Connected after callback', true);
  await page.context().close(); }
{ const page = await newPage(); await page.goto(BASE + '/canva/callback?code=CODE&state=bad'); await page.waitForSelector('text=invalid or has expired');
  ok('callback with a bad state shows the server message and a way back', /invalid or has expired/i.test(await text(page)) && (await page.locator('a[href="/account"]').count()) >= 1);
  await page.context().close(); }
{ const page = await newPage(); calls.length = 0; await page.goto(BASE + '/canva/callback?error=access_denied&state=x'); await page.waitForSelector('text=was not approved');
  ok('user denying access: clear message, no server call', fnCalls('callback').length === 0);
  await page.context().close(); }
{ const page = await newPage(); calls.length = 0; await page.goto(BASE + '/canva/callback'); await page.waitForSelector('text=only opened by Canva');
  ok('callback without parameters: explained, no server call', fnCalls('callback').length === 0);
  await page.context().close(); }

// 5. connected: list, open, create, errors, disconnect
{ state.canva = { configured: true, connected: true, displayName: 'Asha' }; const page = await newPage(); calls.length = 0;
  await page.goto(BASE + '/account?tab=canva'); await page.waitForSelector('li:has-text("Wedding card")');
  ok('connected: designs from Canva are listed', (await page.locator('li:has-text("Wedding card")').count()) >= 1 && fnCalls('list-designs').length >= 1);
  ok('connected: Send for printing links to the quote form with the design link', (await page.locator('a[href^="/quote?link=https%3A%2F%2Fwww.canva.com%2Fdesign%2FDAF1"]').count()) === 1);
  const popupPromise = page.waitForEvent('popup');
  await page.getByRole('button', { name: /open in canva/i }).click(); const popup = await popupPromise; await popup.waitForURL(/canva\.com/);
  ok('Open in Canva fetches a fresh link and opens it in a new tab', fnCalls('get-design').length === 1 && popup.url().includes('/design/DAF1/edit'));
  await popup.close();
  const popup2 = page.waitForEvent('popup');
  await page.getByRole('button', { name: /new design in canva/i }).click(); const p2 = await popup2; await p2.waitForURL(/canva\.com/);
  const create = fnCalls('create-design')[0];
  ok('New design sends the service size to the server and opens the returned edit link', !!create && create.body.spec?.kind && p2.url().includes('/design/DAF2/edit'));
  await p2.close();
  state.createError = { status: 403, body: { error: 'Your Canva account or plan does not allow this action.', code: 'not-permitted' } };
  await page.getByRole('button', { name: /new design in canva/i }).click(); await page.waitForSelector('text=does not allow this action');
  ok('plan/permission refusal is shown as a clear message (no fake success)', true);
  state.createError = { status: 401, body: { error: 'Canva rejected the connection. Please reconnect your Canva account.', code: 'reconnect-required' } };
  await page.getByRole('button', { name: /new design in canva/i }).click(); await page.waitForSelector('text=Please reconnect your Canva account');
  ok('expired connection shows reconnect message', true);
  state.createError = null;
  await page.getByRole('button', { name: /disconnect canva/i }).click(); await page.waitForSelector('button:has-text("Connect my Canva account")');
  ok('disconnect calls the server and returns to Not connected', fnCalls('disconnect').length === 1);
  await page.context().close(); }

// 6. orders / enquiries: pending vs ready
{ state.rest = 'pending'; const page = await newPage();
  await page.goto(BASE + '/account?tab=orders'); await page.waitForSelector('[data-testid=orders-panel]'); await page.waitForTimeout(600);
  ok('orders: honest setup-pending message when the tables do not exist', (await page.locator('[data-testid=orders-panel] >> text=Setup pending').count()) === 1 && (await page.locator('[data-testid=quotations-panel] >> text=Setup pending').count()) === 1);
  await page.goto(BASE + '/account?tab=enquiries'); await page.waitForSelector('[data-testid=enquiries-panel] >> text=Setup pending');
  ok('enquiries: honest setup-pending message', true);
  await page.context().close();
  state.rest = 'ready'; const page2 = await newPage();
  await page2.goto(BASE + '/account?tab=orders'); await page2.waitForSelector('text=Awaiting customer approval');
  ok('orders: rows, 9-step tracker and status label shown', (await page2.locator('[data-testid=orders-panel]').innerText()).includes('Wedding card') && (await page2.locator('ol[aria-label="Order progress"] li').count()) === 8 && (await page2.locator('ol[aria-label="Order progress"] li[aria-current=step]').innerText()).includes('Awaiting customer approval'));
  ok('order status history shown from the history table', /Enquiry received/.test(await page2.locator('[data-testid=orders-panel]').innerText()));
  await page2.goto(BASE + '/account?tab=enquiries'); await page2.waitForSelector('text=Quoted');
  ok('enquiries: rows and status labels shown', /Visiting card/.test(await page2.locator('[data-testid=enquiries-panel]').innerText()));
  await page2.context().close(); }

// 6b. quotation approval goes through the respond_to_quotation function only
{ state.rest = 'ready'; const page = await newPage(); calls.length = 0;
  await page.goto(BASE + '/account?tab=orders'); await page.waitForSelector('[data-testid=quotations-panel] >> text=\u20b91,350');
  ok('quotation shows the total with rush and extra design charges', /Rush/.test(await page.locator('[data-testid=quotations-panel]').innerText()) && /Extra design/.test(await page.locator('[data-testid=quotations-panel]').innerText()));
  await page.getByRole('button', { name: /approve quotation/i }).click(); await page.waitForSelector('text=Quotation approved');
  const rpc = calls.find((c) => c.p === '/rest/v1/rpc/respond_to_quotation');
  ok('approve calls the RPC with the quotation id, never updates the table or order status directly', !!rpc && rpc.body.quotation === 'q1' && rpc.body.accept === true && !calls.some((c) => (c.m === 'PATCH' || c.m === 'PUT') && /quotations|orders/.test(c.p)));
  await page.context().close(); }

// 6c. my designs, uploads, overview
{ state.rest = 'ready'; const page = await newPage(); calls.length = 0;
  await page.goto(BASE + '/account?tab=designs'); await page.waitForSelector('[data-testid=designs-panel] >> text=Diwali post');
  ok('my designs lists saved designs with Open in Canva (noopener) and Send for printing', (await page.locator('[data-testid=designs-panel] a[href="https://www.canva.com/design/D9/edit"][rel*=noopener]').count()) === 1 && (await page.locator('[data-testid=designs-panel] a[href^="/quote?link="]').count()) === 1);
  await page.goto(BASE + '/account?tab=files'); await page.waitForSelector('[data-testid=uploads-panel] >> text=logo.png');
  const input = page.locator('input[type=file]');
  await input.setInputFiles({ name: 'virus.exe', mimeType: 'application/x-msdownload', buffer: Buffer.from('MZ') });
  ok('upload: disallowed type rejected in the browser, nothing sent', /Only JPG, PNG, WebP images and PDF/.test(await page.locator('[data-testid=uploads-panel]').innerText()) && !calls.some((c) => c.p.startsWith('/storage/')));
  await input.setInputFiles({ name: 'big.pdf', mimeType: 'application/pdf', buffer: Buffer.alloc(16 * 1024 * 1024) });
  ok('upload: file over 15 MB rejected', /larger than 15 MB/.test(await page.locator('[data-testid=uploads-panel]').innerText()) && !calls.some((c) => c.p.startsWith('/storage/')));
  await input.setInputFiles({ name: 'my photo (1).png', mimeType: 'image/png', buffer: Buffer.from('PNG') }); await page.waitForSelector('text=File uploaded');
  const up = calls.find((c) => c.p.startsWith('/storage/v1/object/customer-uploads/'));
  ok('upload: valid file goes to the private bucket under the user folder with a safe name', !!up && /customer-uploads\/00000000-0000-4000-8000-0000000000aa\/[0-9a-f-]{36}-my-photo-1-\.png$/.test(up.p));
  ok('upload: metadata row registered', calls.some((c) => c.p === '/rest/v1/customer_files' && c.m === 'POST' && c.body.mime_type === 'image/png'));
  await page.goto(BASE + '/account'); await page.waitForSelector('[data-testid=overview-panel]');
  ok('overview shows counts and links to sections', (await page.locator('[data-testid=overview-panel] button').count()) === 4);
  const tabs = await page.locator('[role=tab]').allInnerTexts();
  ok('dashboard has the 8 requested sections', JSON.stringify(tabs) === JSON.stringify(['Overview', 'Profile', 'Canva connection', 'My designs', 'My enquiries', 'My orders', 'Uploaded files', 'Account settings']));
  await page.context().close(); }

// 7. service page links into the dashboard with the service preselected
{ state.canva = { configured: true, connected: true, displayName: 'Asha' }; const page = await newPage();
  await page.goto(BASE + '/account?canva=hindu-wedding-invitations'); await page.waitForSelector('select[aria-label="Service for the new Canva design"]');
  ok('?canva=<service> preselects that service', (await page.locator('select[aria-label="Service for the new Canva design"]').inputValue()) === 'hindu-wedding-invitations');
  await page.context().close(); }

// 8. one tap from a service page: first time goes to Canva approval and remembers the service; later it opens the editor directly
{ state.canva = { configured: true, connected: false }; const page = await newPage(); calls.length = 0; const saved = [];
  await page.exposeFunction('__rec', (k, v) => saved.push([k, v]));
  await page.addInitScript(() => { const o = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { window.__rec(k, v); return o.call(this, k, v); }; });
  await page.goto(BASE + '/services/wedding-invitations/hindu-wedding-invitations'); await page.getByTestId('design-in-canva').click();
  await page.waitForURL(/canva\.com\/api\/oauth\/authorize/, { timeout: 8000 });
  ok('one tap, not connected: goes straight to Canva approval and remembers the service', fnCalls('start').length === 1 && fnCalls('create-design').length === 0 && saved.some(([k, v]) => k === 'shrishti-canva-intent' && /hindu-wedding-invitations/.test(v)));
  await page.context().close(); }
{ state.canva = { configured: true, connected: false }; const page = await newPage(); calls.length = 0;
  await page.addInitScript(() => localStorage.setItem('shrishti-canva-intent', JSON.stringify({ serviceId: 'hindu-wedding-invitations', title: 'Wedding', spec: { kind: 'preset', name: 'doc' } })));
  await page.goto(BASE + '/canva/callback?code=CODE&state=good'); await page.waitForURL(/canva\.com\/design\/DAF2/, { timeout: 8000 });
  ok('after approval, the new design opens in Canva without another click', fnCalls('callback').length === 1 && fnCalls('create-design').length === 1);
  await page.context().close(); }
{ state.canva = { configured: true, connected: true, displayName: 'Asha' }; const page = await newPage(); calls.length = 0;
  await page.goto(BASE + '/services/wedding-invitations/hindu-wedding-invitations'); await page.getByTestId('design-in-canva').click();
  await page.waitForURL(/canva\.com\/design\/DAF2/, { timeout: 8000 });
  ok('one tap, already connected: opens the editor directly', fnCalls('start').length === 0 && fnCalls('create-design').length === 1);
  await page.context().close(); }

// 9a. coming back from Canva opens the studio WhatsApp by itself
{ const page = await newPage(); await page.route('https://wa.me/**', (route) => route.fulfill({ status: 200, contentType: 'text/html', body: '<h1>whatsapp</h1>' }));
  await page.addInitScript(() => localStorage.setItem('shrishti-canva-last', JSON.stringify({ title: 'Card', serviceId: 'visiting-cards', viewUrl: 'https://www.canva.com/design/DAF3/view' })));
  await page.goto(BASE + '/canva/done'); await page.waitForURL(/wa\.me\/918435307499/, { timeout: 9000 });
  ok('return from Canva opens WhatsApp to the studio number automatically', decodeURIComponent(page.url()).includes('DAF3'));
  await page.context().close(); }
// 9b. the finished design is exported and its download link goes into the WhatsApp message (the studio cannot open a private Canva link)
for (const fail of [false, true]) { state.exportFail = fail; const page = await newPage();
  await page.addInitScript(() => localStorage.setItem('shrishti-canva-last', JSON.stringify({ title: 'Menu', serviceId: 'menu-cards', viewUrl: 'https://www.canva.com/design/DAF5/view', designId: 'DAF5' })));
  await page.route('https://wa.me/**', (route) => route.fulfill({ status: 200, contentType: 'text/html', body: '<h1>whatsapp</h1>' }));
  await page.goto(BASE + '/canva/done'); await page.waitForURL(/wa\.me\/918435307499/, { timeout: 15000 });
  const text = decodeURIComponent(page.url());
  ok(fail ? 'export failure: WhatsApp still opens with the Canva link' : 'export ok: WhatsApp message carries the downloadable design file link', fail ? text.includes('DAF5/view') && !text.includes('export-download') : text.includes('https://export-download.canva.com/DAF5/design.png'));
  await page.context().close(); }
state.exportFail = false;
// 9. after Canva: the return page and the design list send the customer to the studio WhatsApp
{ state.canva = { configured: true, connected: true, displayName: 'Asha' }; const page = await newPage();
  await page.addInitScript(() => localStorage.setItem('shrishti-canva-last', JSON.stringify({ title: 'Wedding card', serviceId: 'hindu-wedding-invitations', viewUrl: 'https://www.canva.com/design/DAF2/view' })));
  await page.goto(BASE + '/canva/done?stay=1'); await page.waitForSelector('[data-testid="done-whatsapp"]');
  const href = await page.getByTestId('done-whatsapp').getAttribute('href');
  ok('return page offers WhatsApp to the studio number with the design link in the message', /^https:\/\/wa\.me\/918435307499\?text=/.test(href ?? '') && decodeURIComponent(href ?? '').includes('https://www.canva.com/design/DAF2/view'));
  await page.goto(BASE + '/account?tab=canva'); await page.waitForSelector('[data-testid="design-whatsapp"]');
  ok('each Canva design in the dashboard has a Send on WhatsApp button', (await page.locator('[data-testid="design-whatsapp"]').count()) >= 1);
  await page.context().close(); }

// 10. payment: approved quotation shows a Pay button; paying (stubbed Razorpay) then opens WhatsApp with a paid message
{ state.payable = true; state.paid = false; state.payError = false; const page = await newPage(); const rzOpened = [];
  await page.exposeFunction('__rz', (o) => { rzOpened.push(o); state.paid = true; });
  await page.addInitScript(() => { window.Razorpay = function (o) { this.o = o; this.on = () => {}; this.open = () => { window.__rz({ key: o.key, order_id: o.order_id, amount: o.amount }); o.handler({ razorpay_payment_id: 'pay_1', razorpay_order_id: o.order_id, razorpay_signature: 'sig' }); }; }; localStorage.setItem('shrishti-canva-last', JSON.stringify({ title: 'Card', serviceId: 'visiting-cards', viewUrl: 'https://www.canva.com/design/DAF4/view' })); });
  await page.route('https://wa.me/**', (route) => route.fulfill({ status: 200, contentType: 'text/html', body: '<h1>whatsapp</h1>' }));
  await page.goto(BASE + '/canva/done'); await page.waitForSelector('[data-testid="done-pay-button"]');
  ok('approved quotation: page offers payment and does not jump to WhatsApp first', (await page.getByTestId('done-pay-button').innerText()).includes('1,350') && !page.url().includes('wa.me'));
  await page.getByTestId('done-pay-button').click(); await page.waitForURL(/wa\.me\/918435307499/, { timeout: 15000 });
  ok('after payment WhatsApp opens with a paid message; the browser sent no amount', decodeURIComponent(page.url()).includes('I have paid Rs 1350') && rzOpened[0]?.amount === 135000 && calls.filter((c) => c.p === '/functions/v1/payments').every((c) => c.body && !('amount' in c.body) && !('amountPaise' in c.body)));
  await page.context().close(); }
{ state.payable = true; state.paid = false; state.payError = true; const page = await newPage();
  await page.addInitScript(() => localStorage.setItem('shrishti-canva-last', JSON.stringify({ title: 'Card', serviceId: 'visiting-cards', viewUrl: '' })));
  await page.goto(BASE + '/canva/done'); await page.waitForSelector('[data-testid="done-pay-button"]'); await page.getByTestId('done-pay-button').click();
  await page.waitForSelector('[role=alert]');
  ok('payment error is shown clearly and the customer can still open WhatsApp', (await page.locator('[role=alert]').innerText()).includes('Approve the quotation') && (await page.locator('a:has-text("open WhatsApp")').count()) === 1);
  await page.context().close(); }
state.payable = false;

console.log(`--- PASS: ${pass}  FAIL: ${fail}`); await browser.close(); process.exit(fail ? 1 : 0);
