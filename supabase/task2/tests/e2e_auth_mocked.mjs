// Customer sign up / login against a mocked Supabase Auth API.  Usage: node e2e_auth_mocked.mjs <dist-built-with-mock-env>
import { createRequire } from 'node:module';
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const { chromium } = createRequire('/opt/node-tools/node_modules/')('playwright');
const DIST = process.argv[2]; const PORT = 4592;
const mime = { '.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.json':'application/json' };
http.createServer((q, r) => { let f = path.join(DIST, q.url.split('?')[0]); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(DIST, 'index.html'); r.writeHead(200, { 'content-type': mime[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(PORT);
const BASE = `http://localhost:${PORT}`;
const cors = { 'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*' };
let pass = 0, fail = 0; const ok = (n, c) => { (c ? pass++ : fail++); console.log((c ? 'PASS ' : 'FAIL ') + n); };

// ---- stateful mock of Supabase Auth
const admins = new Map(); // email -> role (rows of admin_profiles)
const users = new Map();   // email -> { id, password, confirmed, meta }
const tokens = new Map();  // access token -> email
const state = { confirm: true, rateLimit: false };
let calls = [];
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
const project = { id:'00000000-0000-4000-8000-000000000001', share_token:'mtoken-abcdef-0001', customer_name:'', product_id:'weddings-wedding-invitation-cards', template_id:'marigold-evening', preview_data_url:PNG, print_selection:{}, notes:'', status:'draft', created_at:'2026-01-01T00:00:00Z', updated_at:'2026-01-01T00:00:00Z' };
const userObj = (email) => { const u = users.get(email); return { id:u.id, aud:'authenticated', role:'authenticated', email, email_confirmed_at: u.confirmed ? '2026-01-01T00:00:00Z' : null, app_metadata:{ provider:'email' }, user_metadata:u.meta, identities:[], created_at:'2026-01-01T00:00:00Z' }; };
const session = (email) => { const t = 'tok-' + Math.random().toString(36).slice(2); tokens.set(t, email); return { access_token:t, token_type:'bearer', expires_in:3600, expires_at:Math.floor(Date.now()/1000)+3600, refresh_token:'ref-'+t, user:userObj(email) }; };

const browser = await chromium.launch();
async function newPage() {
  const ctx = await browser.newContext(); const page = await ctx.newPage();
  page.on('pageerror', e => console.log('  pageerror', e.message));
  await page.route('https://mock.supabase.co/**', async (route) => {
    const req = route.request(); const url = new URL(req.url()); const p = url.pathname; const m = req.method();
    if (m === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
    const reply = (status, body) => route.fulfill({ status, headers: { ...cors, 'content-type': 'application/json' }, body: body === null ? '' : JSON.stringify(body) });
    let body = null; try { body = req.postDataJSON(); } catch {}
    const bearer = (req.headers()['authorization'] || '').replace('Bearer ', '');
    calls.push({ m, p, q: url.search, body });
    if (state.rateLimit && p.startsWith('/auth/v1/') && p !== '/auth/v1/user') return reply(429, { code:429, error_code:'over_request_rate_limit', msg:'Request rate limit reached' });
    if (p === '/auth/v1/signup') {
      const email = body.email; const existing = users.get(email);
      if (!existing) users.set(email, { id: crypto.randomUUID(), password: body.password, confirmed: !state.confirm, meta: body.data || {} });
      const u = users.get(email);
      if (state.confirm || existing) return reply(200, userObj(email));          // no session: confirmation pending (same reply for known emails)
      return reply(200, session(email));
    }
    if (p === '/auth/v1/token' && url.searchParams.get('grant_type') === 'password') {
      const u = users.get(body.email);
      if (!u || u.password !== body.password) return reply(400, { code:400, error_code:'invalid_credentials', msg:'Invalid login credentials' });
      if (!u.confirmed) return reply(400, { code:400, error_code:'email_not_confirmed', msg:'Email not confirmed' });
      return reply(200, session(body.email));
    }
    if (p === '/auth/v1/user') {
      const email = tokens.get(bearer); if (!email) return reply(401, { code:401, msg:'invalid JWT' });
      if (m === 'PUT') { const u = users.get(email); if (body.password) u.password = body.password; if (body.data) u.meta = { ...u.meta, ...body.data }; }
      return reply(200, userObj(email));
    }
    if (p === '/rest/v1/admin_profiles') {
      const email = tokens.get(bearer); const role = email ? admins.get(email) : undefined;
      if (!role) return (req.headers()['accept'] || '').includes('pgrst.object') ? reply(406, { code: 'PGRST116', message: 'no rows' }) : reply(200, []);
      const row = { id: users.get(email).id, email, display_name: 'Studio', role };
      return reply(200, (req.headers()['accept'] || '').includes('pgrst.object') ? row : [row]);
    }
    if (p === '/auth/v1/logout') return reply(204, null);
    if (p === '/auth/v1/recover') return reply(200, {});
    if (p === '/rest/v1/rpc/get_design_project_by_token') { const { preview_data_url, ...light } = project; return reply(200, body.p_token === project.share_token ? [{ ...light, preview_data_url:'inline:' }] : []); }
    if (p === '/rest/v1/rpc/get_design_preview_by_token') return reply(200, PNG);
    if (p === '/functions/v1/submit-enquiry') return reply(200, { ok:true, id:'x', ack:'not-configured' });
    if (p.startsWith('/rest/v1/')) return reply(200, []);
    return reply(404, {});
  });
  return page;
}
const authCalls = (suffix) => calls.filter(c => c.p === '/auth/v1/' + suffix);
const bodyText = async (page) => (await page.locator('body').innerText()).replace(/\s+/g, ' ');
const fill = async (page, sel, v) => { await page.locator(sel).first().fill(v); };

// 1. logged-out basics
{ const page = await newPage();
  await page.goto(BASE + '/'); await page.waitForSelector('header');
  ok('header shows "Log in" when signed out', (await page.locator('header a[href="/login"]').count()) >= 1);
  ok('no studio login link in the public header; one owner login link in the footer', (await page.locator('header a[href="/admin"]').count()) === 0 && (await page.locator('footer a[href="/admin"]').count()) === 1);
  await page.goto(BASE + '/account'); await page.waitForURL(/\/login\?next=%2Faccount/, { timeout: 8000 });
  ok('/account redirects a signed-out visitor to /login with next=/account', page.url().includes('/login?next=%2Faccount'));
  const robots = await page.evaluate(() => document.querySelector('meta[name=robots]')?.content);
  ok('account pages are noindex', /noindex/.test(robots || ''));
  await page.context().close(); }

// 2. sign-up validation blocks bad input before any request
{ const page = await newPage(); calls = [];
  await page.goto(BASE + '/signup'); await page.waitForSelector('form');
  await page.getByRole('button', { name: 'Create account' }).click();
  let t = await bodyText(page);
  ok('empty form shows name/email/password/terms errors', /enter your name/i.test(t) && /enter your email/i.test(t) && /at least 8 characters/i.test(t) && /accept the terms/i.test(t));
  await fill(page, '#name', 'Asha Rao'); await fill(page, '#email', 'asha@example.com'); await fill(page, '#password', 'password'); await fill(page, '#confirm', 'password2');
  await page.locator('input[name=agree]').check(); await page.getByRole('button', { name: 'Create account' }).click();
  t = await bodyText(page);
  ok('weak password (no number) and mismatched confirm are rejected', /letter and one number/i.test(t) && /do not match/i.test(t));
  await fill(page, '#phone', '12345'); await page.getByRole('button', { name: 'Create account' }).click();
  ok('bad phone rejected', /valid phone/i.test(await bodyText(page)));
  ok('no sign-up request was sent for invalid input', authCalls('signup').length === 0);
  await page.context().close(); }

// 3. sign-up with email confirmation: no session, generic message, same for an already-registered address
async function signup(page, email, name = 'Asha Rao') {
  await page.goto(BASE + '/signup'); await page.waitForSelector('form');
  await fill(page, '#name', name); await fill(page, '#email', email); await fill(page, '#phone', '98765 43210');
  await fill(page, '#password', 'Passw0rdOK'); await fill(page, '#confirm', 'Passw0rdOK');
  await page.locator('input[name=agree]').check(); await page.getByRole('button', { name: 'Create account' }).click();
}
{ const page = await newPage(); calls = []; state.confirm = true;
  await signup(page, 'asha@example.com'); await page.waitForSelector('text=Check your email');
  const c = authCalls('signup')[0];
  ok('sign-up request carries name and phone as profile data, plus a /login redirect', c?.body?.data?.full_name === 'Asha Rao' && c.body.data.phone === '98765 43210' && /redirect_to=.*%2Flogin/.test(c.q || ''));
  ok('confirmation message shown, no session created', (await bodyText(page)).includes('asha@example.com') && (await page.evaluate(() => Object.keys(localStorage).filter(k => k.includes('auth-token')).length)) === 0);
  const first = (await bodyText(page)).match(/Check your email.*?spam folder\./i)?.[0]?.toLowerCase();
  await signup(page, 'asha@example.com'); await page.waitForSelector('text=Check your email');
  const second = (await bodyText(page)).match(/Check your email.*?spam folder\./i)?.[0]?.toLowerCase();
  ok('registering the same email again shows the identical message (no account enumeration)', !!first && first === second);
  await page.context().close(); }

// 4. login failures
{ const page = await newPage(); calls = [];
  await page.goto(BASE + '/login'); await page.waitForSelector('form');
  await fill(page, '#email', 'asha@example.com'); await fill(page, '#password', 'Passw0rdOK'); await page.getByRole('button', { name: 'Log in' }).click();
  await page.waitForSelector('text=confirm your email');
  ok('unconfirmed email gets a clear "confirm your email" message', true);
  users.get('asha@example.com').confirmed = true;
  await fill(page, '#password', 'WrongPass1'); await page.getByRole('button', { name: 'Log in' }).click(); await page.waitForSelector('[role=alert]');
  const wrong = await bodyText(page);
  await fill(page, '#email', 'nobody@example.com'); await page.getByRole('button', { name: 'Log in' }).click(); await page.waitForTimeout(500);
  const unknown = await bodyText(page);
  ok('wrong password and unknown email give the same message', /Incorrect email or password\./.test(wrong) && /Incorrect email or password\./.test(unknown));
  for (let i = 0; i < 3; i++) { await page.getByRole('button', { name: /Log in|Logging/ }).click({ timeout: 1500 }).catch(() => {}); await page.waitForTimeout(300); }
  await page.waitForTimeout(400);
  ok('after 5 failed attempts the form locks for 30 seconds', /try again in \d+ seconds/i.test(await bodyText(page)) && await page.getByRole('button', { name: 'Log in' }).isDisabled());
  await page.context().close(); }

// 5. successful login, next= handling, header, account page, prefill, profile, password, logout
{ const page = await newPage(); calls = [];
  await page.goto(BASE + '/login?next=https%3A%2F%2Fevil.example'); await page.waitForSelector('form');
  await fill(page, '#email', 'asha@example.com'); await fill(page, '#password', 'Passw0rdOK'); await page.getByRole('button', { name: 'Log in' }).click();
  await page.waitForURL(/\/account$/, { timeout: 8000 });
  ok('login with a hostile next= lands on /account, never on another site', new URL(page.url()).origin === BASE && page.url().endsWith('/account'));
  await page.waitForSelector('text=asha@example.com'); await page.getByRole('tab', { name: 'Profile' }).click(); await page.waitForSelector('#account-name');
  ok('account page shows the profile name and email', (await bodyText(page)).toLowerCase().includes('asha rao') && (await page.locator('#account-name').inputValue()) === 'Asha Rao' && (await page.locator('#account-phone').inputValue()) === '98765 43210');
  ok('header shows the first name instead of "Log in"', (await page.locator('header a[href="/account"]', { hasText: 'Asha' }).count()) === 1 && (await page.locator('header a[href="/login"]').count()) === 0);
  await page.reload(); await page.waitForSelector('text=asha@example.com');
  ok('session survives a page reload', true);
  await page.goto(BASE + '/login'); await page.waitForURL(/\/account$/, { timeout: 8000 });
  ok('visiting /login while signed in goes straight to the account', true);

  await page.getByRole('tab', { name: 'Profile' }).click();
  await fill(page, '#account-name', 'Asha R. Rao'); await page.getByRole('button', { name: 'Save details' }).click(); await page.waitForSelector('text=details have been saved');
  ok('profile update sends full_name and phone', calls.some(c => c.m === 'PUT' && c.p === '/auth/v1/user' && c.body?.data?.full_name === 'Asha R. Rao'));
  await fill(page, '#account-phone', 'abc'); await page.getByRole('button', { name: 'Save details' }).click();
  ok('invalid phone blocked on the account page', /valid phone/i.test(await bodyText(page)));
  await fill(page, '#account-phone', '98765 43210');

  await page.getByRole('tab', { name: 'Account settings' }).click();
  await fill(page, '#new-password', 'short'); await fill(page, '#confirm-password', 'short'); await page.getByRole('button', { name: 'Change password' }).click();
  ok('weak new password blocked', /at least 8 characters/i.test(await bodyText(page)));
  await fill(page, '#new-password', 'NewPassw0rd'); await fill(page, '#confirm-password', 'NewPassw0rd'); await page.getByRole('button', { name: 'Change password' }).click(); await page.waitForSelector('text=password has been changed');
  ok('password change reaches the auth API', users.get('asha@example.com').password === 'NewPassw0rd');

  await page.goto(BASE + `/enquiry/${project.share_token}`); await page.waitForSelector('form');
  await page.waitForFunction(() => document.querySelector('input[placeholder="10-digit mobile number"]')?.value);
  ok('enquiry form is prefilled from the account (name and phone)', (await page.getByPlaceholder('e.g. Ramesh Sharma').inputValue()) !== '' && (await page.getByPlaceholder('10-digit mobile number').inputValue()) === '98765 43210');

  await page.goto(BASE + '/account'); await page.waitForSelector('text=asha@example.com');
  await page.getByRole('button', { name: 'Log out' }).click(); await page.waitForURL(BASE + '/', { timeout: 8000 });
  ok('log out calls the API, clears the session and returns home', authCalls('logout').length >= 1 && (await page.evaluate(() => Object.keys(localStorage).filter(k => k.includes('auth-token')).length)) === 0);
  await page.goto(BASE + '/account'); await page.waitForURL(/\/login/, { timeout: 8000 });
  ok('after log out /account is protected again', true);
  await page.context().close(); }

// 6. forgot / reset password
{ const page = await newPage(); calls = [];
  await page.goto(BASE + '/forgot-password'); await page.waitForSelector('form');
  await fill(page, '#email', 'not-an-email'); await page.getByRole('button', { name: 'Send reset link' }).click();
  ok('forgot-password validates the address first', /valid email/i.test(await bodyText(page)) && authCalls('recover').length === 0);
  await fill(page, '#email', 'nobody@example.com'); await page.getByRole('button', { name: 'Send reset link' }).click(); await page.waitForSelector('text=reset link is on its way');
  const unknownMsg = await bodyText(page);
  await page.goto(BASE + '/forgot-password'); await fill(page, '#email', 'asha@example.com'); await page.getByRole('button', { name: 'Send reset link' }).click(); await page.waitForSelector('text=reset link is on its way');
  ok('reset gives the same message for known and unknown addresses; redirect points to /reset-password', unknownMsg.includes('reset link is on its way') && /redirect_to=.*%2Freset-password/.test(authCalls('recover')[0].q || ''));
  await page.goto(BASE + '/reset-password'); await page.waitForSelector('text=reset link has expired');
  ok('/reset-password without a recovery link shows the expired page', true);
  await page.context().close(); }
{ const page = await newPage(); calls = [];
  tokens.set('rec-token', 'asha@example.com');
  await page.goto(BASE + '/reset-password#access_token=rec-token&refresh_token=rec-ref&expires_in=3600&token_type=bearer&type=recovery');
  await page.waitForSelector('text=Choose a new password', { timeout: 8000 });
  ok('recovery link opens the new-password form', true);
  await fill(page, '#password', 'weak'); await fill(page, '#confirm', 'weak'); await page.getByRole('button', { name: 'Save new password' }).click();
  ok('weak reset password rejected', /at least 8 characters/i.test(await bodyText(page)));
  await fill(page, '#password', 'ResetPassw0rd'); await fill(page, '#confirm', 'ResetPassw0rd'); await page.getByRole('button', { name: 'Save new password' }).click();
  await page.waitForURL(/\/account$/, { timeout: 8000 });
  ok('new password saved and customer lands on the account page', users.get('asha@example.com').password === 'ResetPassw0rd');
  await page.context().close(); }

// 6b. email confirmation switched off in Supabase: sign-up logs the customer straight in
{ const page = await newPage(); calls = []; state.confirm = false;
  await signup(page, 'ravi@example.com', 'Ravi Kumar'); await page.waitForURL(/\/account$/, { timeout: 8000 });
  await page.waitForSelector('text=ravi@example.com');
  ok('with auto-confirm, sign-up signs in and opens the account page', (await bodyText(page)).toLowerCase().includes('ravi kumar') && (await bodyText(page)).includes('ravi@example.com'));
  state.confirm = true; await page.context().close(); }

// 7. server rate limit message, and unaffected studio login
{ const page = await newPage(); state.rateLimit = true;
  await page.goto(BASE + '/login'); await page.waitForSelector('form');
  await fill(page, '#email', 'asha@example.com'); await fill(page, '#password', 'x'); await page.getByRole('button', { name: 'Log in' }).click(); await page.waitForSelector('[role=alert]');
  ok('server rate limit shows a friendly "too many attempts" message', /too many attempts/i.test(await bodyText(page)));
  state.rateLimit = false;
  await page.goto(BASE + '/admin'); await page.waitForTimeout(1200);
  ok('studio /admin login screen still works for a signed-out visitor', /studio|sign in|log in/i.test(await bodyText(page)));
  await page.context().close(); }

// 8. customers and the owner use different doors
{ users.set('owner@studio.test', { id: crypto.randomUUID(), password: 'OwnerPass1', confirmed: true, meta: {} }); admins.set('owner@studio.test', 'owner');
  users.set('designer@studio.test', { id: crypto.randomUUID(), password: 'DesignPass1', confirmed: true, meta: {} }); admins.set('designer@studio.test', 'designer');
  const page = await newPage();
  await page.goto(BASE + '/login'); await page.waitForSelector('form');
  await fill(page, '#email', 'owner@studio.test'); await fill(page, '#password', 'OwnerPass1'); await page.getByRole('button', { name: 'Log in' }).click(); await page.waitForSelector('[role=alert]');
  ok('the owner account is refused on the customer login with a pointer to the studio page', /studio owner account/i.test(await bodyText(page)) && (await page.evaluate(() => Object.keys(localStorage).filter(k => k.includes('auth-token')).length)) === 0 && page.url().includes('/login'));
  ok('customer login page links to the owner login', (await page.locator('a[href="/admin"]').count()) >= 1);
  await page.goto(BASE + '/admin'); await page.waitForSelector('input[type=email]');
  await page.fill('input[type=email]', 'designer@studio.test'); await page.fill('input[type=password]', 'DesignPass1'); await page.getByRole('button', { name: 'Sign in' }).click();
  await page.waitForFunction(() => /only the studio owner/i.test(document.body.innerText), null, { timeout: 8000 });
  ok('a non-owner studio role is denied on the admin page', true);
  await page.context().close();
  const p2 = await newPage();
  await p2.goto(BASE + '/admin'); await p2.waitForSelector('input[type=email]');
  await p2.fill('input[type=email]', 'owner@studio.test'); await p2.fill('input[type=password]', 'OwnerPass1'); await p2.getByRole('button', { name: 'Sign in' }).click();
  await p2.waitForTimeout(2500);
  const t = await bodyText(p2);
  ok('the owner signs in on the admin page and is not denied', !/only the studio owner|not listed as a studio admin/i.test(t) && !/sign in/i.test(await p2.locator('button:has-text("Sign in")').allInnerTexts().then((a) => a.join(' '))));
  await p2.context().close(); }

await browser.close();
console.log(`--- PASS: ${pass}  FAIL: ${fail}`); process.exit(fail ? 1 : 0);
