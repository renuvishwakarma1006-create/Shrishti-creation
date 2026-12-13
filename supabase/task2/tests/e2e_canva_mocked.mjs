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
const state = { canva: { configured: true, connected: false }, rest: 'pending', fnDown: false, designs: [{ canvaDesignId: 'DAF1', title: 'Wedding card', serviceId: '', editUrl: '', viewUrl: 'https://www.canva.com/design/DAF1/view', thumbnailUrl: '', exportUrl: '', notes: '', saved: false }], createError: null };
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
        case 'get-design': return reply(200, { design: { ...state.designs[0], editUrl: 'https://www.canva.com/design/DAF1/edit' } });
        default: return reply(400, { error: 'unknown' });
      }
    }
    if (p === '/rest/v1/orders' || p === '/rest/v1/enquiries') {
      if (state.rest === 'pending') return reply(404, { code: '42P01', message: 'relation "public.orders" does not exist' });
      return reply(200, p.endsWith('orders') ? [{ id: 'o1', service_title: 'Wedding card', status: 'awaiting_customer_approval', quantity: '500', amount: null, created_at: '2026-12-01T00:00:00Z' }] : [{ id: 'e1', product_name: 'Visiting card', status: 'quoted', quantity: '', created_at: '2026-12-02T00:00:00Z' }]);
    }
    if (p.startsWith('/rest/v1/')) return reply(200, []);
    return reply(404, {});
  });
  return page;
}
const text = async (page) => (await page.locator('body').innerText()).replace(/\s+/g, ' ');
const fnCalls = (a) => calls.filter((c) => c.p === '/functions/v1/canva' && c.body?.action === a);

// 1. not configured -> pending, honest, no connect button
{ state.canva = { configured: false, connected: false }; const page = await newPage();
  await page.goto(BASE + '/account'); await page.waitForSelector('[data-testid=canva-panel]'); await page.waitForSelector('[data-testid=canva-pending]');
  ok('not configured: shows Setup pending and explains the alternative', /setup pending/i.test(await text(page)) && (await page.locator('[data-testid=canva-pending] a[href="/quote"]').count()) === 1);
  ok('not configured: no connect button', (await page.getByRole('button', { name: /connect my canva/i }).count()) === 0);
  ok('requests carry the signed-in session token', fnCalls('status').every((c) => /^Bearer /.test(c.auth ?? '')));
  await page.context().close(); }

// 2. function not deployed -> same honest state, no error crash
{ state.fnDown = true; const page = await newPage();
  await page.goto(BASE + '/account'); await page.waitForSelector('[data-testid=canva-pending]');
  ok('function not deployed: shows pending (not a crash)', /not switched on/i.test(await text(page)));
  state.fnDown = false; await page.context().close(); }

// 3. configured but not connected -> connect starts the real authorize redirect
{ state.canva = { configured: true, connected: false }; const page = await newPage(); calls.length = 0;
  await page.goto(BASE + '/account'); await page.getByRole('button', { name: /connect my canva/i }).click();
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
  await page.goto(BASE + '/account'); await page.waitForSelector('li:has-text("Wedding card")');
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
  await page.goto(BASE + '/account'); await page.waitForSelector('[data-testid=orders-panel]'); await page.waitForTimeout(600);
  ok('orders/enquiries: honest setup-pending message when the tables do not exist', (await page.locator('[data-testid=orders-panel] >> text=Setup pending').count()) === 1 && (await page.locator('[data-testid=enquiries-panel] >> text=Setup pending').count()) === 1);
  await page.context().close();
  state.rest = 'ready'; const page2 = await newPage();
  await page2.goto(BASE + '/account'); await page2.waitForSelector('text=Awaiting customer approval'); await page2.waitForSelector('text=Quoted');
  ok('orders/enquiries: rows and status labels shown', (await page2.locator('[data-testid=orders-panel]').innerText()).includes('Wedding card') && /quoted/i.test(await page2.locator('[data-testid=enquiries-panel]').innerText()) && /Visiting card/.test(await page2.locator('[data-testid=enquiries-panel]').innerText()));
  await page2.context().close(); }

// 7. service page links into the dashboard with the service preselected
{ state.canva = { configured: true, connected: true, displayName: 'Asha' }; const page = await newPage();
  await page.goto(BASE + '/account?canva=hindu-wedding-invitations'); await page.waitForSelector('select[aria-label="Service for the new Canva design"]');
  ok('?canva=<service> preselects that service', (await page.locator('select[aria-label="Service for the new Canva design"]').inputValue()) === 'hindu-wedding-invitations');
  await page.context().close(); }

console.log(`--- PASS: ${pass}  FAIL: ${fail}`); await browser.close(); process.exit(fail ? 1 : 0);
