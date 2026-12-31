import { createRequire } from 'node:module';
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const require = createRequire('/opt/node-tools/node_modules/');
const { chromium } = require('playwright');
const DIST = process.argv[2];
const mime = { '.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png', '.jpg': 'image/jpeg','.json':'application/json' };
const server = http.createServer((q, r) => { let f = path.join(DIST, q.url.split('?')[0]); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(DIST, 'index.html'); r.writeHead(200, { 'content-type': mime[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(4599);

// ---- stateful emulation of the live contract (21 legacy rows)
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
const rows = [];
for (let i = 1; i <= 21; i++) rows.push({ id: `00000000-0000-4000-8000-${String(i).padStart(12,'0')}`, share_token: `m${(1.7e12 + i*1e6).toString(36)}-${(i*7919).toString(36).padStart(5,'0')}`, customer_name:`cust${i}`, product_id:'weddings-wedding-invitation-cards', template_id:'marigold-evening', preview_data_url: i<=17 ? PNG : 'https://mock.supabase.co/storage/v1/object/sign/design-previews/old/preview.png?token=EXPIRED', document:{objects:[i]}, print_selection:{}, notes:'', status:'draft', created_at:'2026-01-01T00:00:00Z', updated_at:'2026-01-01T00:00:00Z' });
rows[20].preview_data_url = 'storage:' + rows[20].id + '/preview.png';
const calls = []; const objects = new Set(rows.slice(17).map(r => r.id + '/preview.png'));
const tokenRe = /^[A-Za-z0-9_-]{6,80}$/;
const cors = { 'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*' };
let pass = 0, fail = 0; const ok = (name, c) => { (c ? pass++ : fail++); console.log((c ? 'PASS ' : 'FAIL ') + name); };

const browser = await chromium.launch();
async function newPage() {
  const ctx = await browser.newContext(); const page = await ctx.newPage();
  // Visitors must sign in first (entry gate), so these browsing tests start from a signed-in customer session.
  await page.addInitScript(() => { try {
    if (!window.localStorage.getItem('__e2e_anon__')) window.localStorage.setItem('sb-mock-auth-token', JSON.stringify({ access_token: 'x.y.z', refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, user: { id: '00000000-0000-0000-0000-00000000000a', aud: 'authenticated', role: 'authenticated', email: 'asha@example.com', user_metadata: { name: 'Asha' }, app_metadata: {}, created_at: '2026-01-01T00:00:00Z' } }));
  } catch {} });
  page.on('pageerror', e => console.log('  pageerror', e.message));
  await page.route('https://mock.supabase.co/**', async (route) => {
    const req = route.request(); const url = new URL(req.url()); const p = url.pathname;
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
    const reply = (status, body) => route.fulfill({ status, headers: { ...cors, 'content-type': 'application/json' }, body: JSON.stringify(body) });
    let body = null; try { body = req.postDataJSON(); } catch {}
    calls.push({ m: req.method(), p, body });
    if (p === '/rest/v1/rpc/get_design_project_by_token') {
      const t = body.p_token; const r = tokenRe.test(t) ? rows.find(x => x.share_token === t) : null;
      if (!r) return reply(200, []); const { document, ...light } = r;
      if (light.preview_data_url.startsWith('data:')) light.preview_data_url = 'inline:';   // lookup never returns the base64
      return reply(200, [light]);
    }
    if (p === '/rest/v1/rpc/get_design_preview_by_token') {
      const r = tokenRe.test(body.p_token) ? rows.find(x => x.share_token === body.p_token) : null;
      return reply(200, r && r.preview_data_url.startsWith('data:image/') ? r.preview_data_url : null);
    }
    if (p === '/rest/v1/rpc/save_design_project') {
      const b = body; const ex = rows.find(x => x.id === b.p_id);
      if (!tokenRe.test(b.p_token) || (!ex && b.p_token.length < 22) || (ex && ex.share_token !== b.p_token) || (!ex && rows.some(x => x.share_token === b.p_token))) return reply(403, { code:'42501', message:'not authorised' });
      const map = { customer_name:'p_customer_name', product_id:'p_product_id', template_id:'p_template_id', document:'p_document', print_selection:'p_print_selection', notes:'p_notes', status:'p_status' };
      if (ex) { for (const [c,a] of Object.entries(map)) if (b[a] !== null && b[a] !== undefined) ex[c] = b[a]; ex.updated_at = new Date().toISOString(); }
      else rows.push({ id:b.p_id, share_token:b.p_token, customer_name:b.p_customer_name??'', product_id:b.p_product_id??'', template_id:b.p_template_id??'', preview_data_url:'', document:b.p_document??{}, print_selection:b.p_print_selection??{}, notes:b.p_notes??'', status:b.p_status??'draft', created_at:new Date().toISOString(), updated_at:new Date().toISOString() });
      return reply(200, [{ id:b.p_id, updated_at:new Date().toISOString() }]);
    }
    if (p === '/functions/v1/design-preview') {
      if (body?.action === 'url') { const r = rows.find(x => x.share_token === body.token); if (!r || !objects.has(r.id + '/preview.png')) return reply(404, { error:'not authorised' }); return reply(200, { url: PNG }); }
      const r = rows.find(x => x.id === body.projectId && x.share_token === body.token); if (!r) return reply(404, { error:'not authorised' });
      objects.add(r.id + '/preview.png'); r.preview_data_url = 'storage:' + r.id + '/preview.png'; return reply(200, { ok:true });
    }
    if (p === '/functions/v1/submit-enquiry') {
      if (state.enquiryFn === 'down') return reply(404, { error: 'NOT_FOUND' });
      if (state.enquiryFn === 'reject') return reply(429, { error: 'Too many enquiries just now.' });
      return reply(200, { ok: true, id: 'srv-1', ack: state.ack ?? 'not-configured' });
    }
    if (p === '/functions/v1/upload-design') return reply(200, { ok: true, path: 'enquiry/3f2b8c1a-0d4e-4b7a-9c11-5e6f7a8b9c0d.jpg' });
    if (p === '/rest/v1/enquiries' && req.method() === 'POST') return reply(201, []);
    if (p.startsWith('/rest/v1/')) return reply(200, []);  // empty catalogue -> sample data
    return reply(404, {});
  });
  return page;
}
const state = { enquiryFn: 'up' };
const rpcCalls = (n) => calls.filter(c => c.p.endsWith('/rpc/' + n));
const forbidden = () => calls.filter(c => /\/rest\/v1\/design_(projects|assets)/.test(c.p) || c.p.startsWith('/storage/'));

// 1. every one of the 21 legacy links opens in a FRESH browser
let okCount = 0;
for (const r of rows.slice(0, 21)) {
  const page = await newPage(); calls.length = 0;
  await page.goto(`http://localhost:4599/preview/${r.share_token}`);
  try { await page.waitForSelector('img[alt="Customised design preview"]', { timeout: 8000 }); okCount++; } catch { console.log('  failed for', r.share_token, await page.locator('body').innerText().then(t=>t.slice(0,120))); }
  await page.context().close();
}
ok('all 21 legacy preview links render in a fresh browser (data:, expired https, storage: marker)', okCount === 21);

// 2. expired https + marker go through the function; data: does not
{ const page = await newPage(); calls.length = 0;
  await page.goto(`http://localhost:4599/preview/${rows[18].share_token}`); await page.waitForSelector('img[alt="Customised design preview"]');
  ok('expired signed-URL preview is exchanged for a fresh URL via the function', calls.some(c => c.p === '/functions/v1/design-preview' && c.body?.action === 'url' && c.body.token === rows[18].share_token));
  ok('no direct design_projects/design_assets/storage requests', forbidden().length === 0);
  const src = await page.locator('img[alt="Customised design preview"]').getAttribute('src'); ok('image src is the fresh URL, not the expired one', !src.includes('EXPIRED'));
  await page.context().close(); }
{ const page = await newPage(); calls.length = 0;
  await page.goto(`http://localhost:4599/preview/${rows[0].share_token}`); await page.waitForSelector('img[alt="Customised design preview"]');
  ok('inline preview: lookup RPC + on-demand preview RPC, no Edge Function call', calls.every(c => c.p !== '/functions/v1/design-preview') && rpcCalls('get_design_project_by_token').length === 1 && rpcCalls('get_design_preview_by_token').length === 1 && rpcCalls('get_design_preview_by_token')[0].body.p_token === rows[0].share_token);
  await page.context().close(); }

// 3. bad tokens
for (const [label, tok] of [['unknown', 'nosuchtoken-xyz'], ['malformed', 'a%20b%20c%20d%20e']]) {
  const page = await newPage(); calls.length = 0; await page.goto(`http://localhost:4599/preview/${tok}`);
  await page.waitForTimeout(1200); const text = await page.locator('body').innerText();
  ok(`${label} token shows a not-found/invalid message and no image`, !(await page.locator('img[alt="Customised design preview"]').count()) && /not|invalid|couldn|find/i.test(text));
  await page.context().close(); }

// 4. enquiry on a legacy link: only changed fields, no preview re-upload, no document in payload
{ const r = rows[2]; const before = JSON.stringify(r.document); const prevBefore = r.preview_data_url;
  const page = await newPage(); calls.length = 0;
  await page.goto(`http://localhost:4599/enquiry/${r.share_token}`); await page.waitForSelector('form');
  await page.getByPlaceholder('e.g. Ramesh Sharma').fill('Asha');
  await page.getByPlaceholder('10-digit mobile number').fill('9876543210');
  for (const sel of await page.locator('select').all()) { if (await sel.inputValue() === '') await sel.selectOption({ index: 1 }).catch(()=>{}); }
  await page.getByRole('button', { name: /submit enquiry/i }).click();
  await page.waitForTimeout(2500);
  console.log('  body:', (await page.locator('body').innerText()).replace(/\s+/g,' ').slice(0,0));
  const save = rpcCalls('save_design_project')[0];
  ok('legacy short token: enquiry update accepted (legacy token preserved)', rows[2].share_token.length < 22 && rows[2].customer_name === 'Asha' && rows[2].status === 'ready');
  ok('enquiry: save_design_project called with id + token', !!save && save.body.p_id === r.id && save.body.p_token === r.share_token);
  ok('enquiry: document is null (never resent)', !!save && save.body.p_document === null);
  ok('enquiry: only name/notes/print selection/status sent', !!save && save.body.p_product_id === null && save.body.p_template_id === null && save.body.p_customer_name === 'Asha' && save.body.p_status === 'ready');
  ok('enquiry: no preview re-upload', !calls.some(c => c.p === '/functions/v1/design-preview' && c.body?.dataUrl));
  ok('enquiry: stored document and preview untouched', JSON.stringify(r.document) === before && r.preview_data_url === prevBefore);
  const fn = calls.find(c => c.p === '/functions/v1/submit-enquiry');
  ok('enquiry: sent through submit-enquiry with in-app preview link, empty honeypot, project + token', !!fn && String(fn.body?.previewUrl).includes('/preview/' + r.share_token) && fn.body.website === '' && fn.body.projectId === r.id && fn.body.shareToken === r.share_token && fn.body.customerPhone === '9876543210');
  ok('enquiry: no direct enquiries insert while the function works', !calls.some(c => c.p === '/rest/v1/enquiries' && c.m === 'POST'));
  ok('enquiry: no direct design_projects/design_assets/storage requests', forbidden().length === 0);
  await page.context().close(); }

// 4b. submit-enquiry unavailable or refusing -> never a direct insert; the customer sees a clear message
for (const mode of ['down', 'reject']) {
  state.enquiryFn = mode; const r = rows[2];
  const page = await newPage(); calls.length = 0;
  await page.goto(`http://localhost:4599/enquiry/${r.share_token}`); await page.waitForSelector('form');
  await page.getByPlaceholder('e.g. Ramesh Sharma').fill('Asha');
  await page.getByPlaceholder('10-digit mobile number').fill('9876543210');
  for (const sel of await page.locator('select').all()) { if (await sel.inputValue() === '') await sel.selectOption({ index: 1 }).catch(()=>{}); }
  await page.getByRole('button', { name: /submit enquiry/i }).click();
  await page.waitForTimeout(2500);
  const direct = calls.some(c => c.p === '/rest/v1/enquiries' && c.m === 'POST');
  const text = await page.locator('body').innerText();
  if (mode === 'down') ok('function down (404): NO direct-insert bypass, clear retry message shown, no success panel', !direct && /could not send your enquiry right now/i.test(text) && !/enquiry received/i.test(text));
  else ok('function refuses (429): no direct-insert bypass, message shown to the customer', !direct && /too many enquiries/i.test(text));
  await page.context().close();
}
state.enquiryFn = 'up';
// 4c. acknowledgement result is reported by the server
for (const [ack, expectSent] of [['sent', true], ['not-configured', false]]) {
  state.ack = ack; const r = rows[2];
  const page = await newPage(); calls.length = 0;
  await page.goto(`http://localhost:4599/enquiry/${r.share_token}`); await page.waitForSelector('form');
  await page.getByPlaceholder('e.g. Ramesh Sharma').fill('Asha');
  await page.getByPlaceholder('10-digit mobile number').fill('9876543210');
  for (const sel of await page.locator('select').all()) { if (await sel.inputValue() === '') await sel.selectOption({ index: 1 }).catch(()=>{}); }
  await page.getByRole('button', { name: /submit enquiry/i }).click();
  await page.waitForTimeout(2500);
  const text = await page.locator('body').innerText();
  ok(`ack=${ack}: ${expectSent ? 'automatic acknowledgement message shown' : 'manual reply path shown'}; no whatsapp-ack call from the browser`, /enquiry received/i.test(text) && /automatic acknowledgement has been/i.test(text) === expectSent && !calls.some(c => c.p.includes('whatsapp-ack')));
  await page.context().close();
}
state.ack = undefined;

// 5. restructured site: navigation, services, portfolio, removed editors, quote form
const BASE = 'http://localhost:4599';
{ const page = await newPage(); calls.length = 0;
  await page.goto(BASE + '/'); await page.waitForSelector('header nav');
  const nav = (await page.locator('header nav a').allInnerTexts()).map(t => t.trim());
  ok('primary nav is the six items (no Canva page)', JSON.stringify(nav.map((x) => x.toLowerCase())) === JSON.stringify(['Home', 'Products & Services', 'Design Templates', 'My Orders', 'About Us', 'Contact Us'].map((x) => x.toLowerCase())));
  const body = await page.locator('body').innerText();
  ok('home has no editor / video studio / template wording', !/video studio|design studio|start designing/i.test(body));
  ok('home has Start Your Design, enquiry and WhatsApp actions', (await page.locator('a[href="/services"]').count()) >= 2 && (await page.locator('a[href="/quote"]').count()) >= 1 && (await page.locator('a[href*="wa.me"]').count()) >= 1);
  await page.context().close(); }
{ const page = await newPage();
  await page.goto(BASE + '/services'); await page.waitForSelector('h1');
  ok('services page shows the 7 categories', (await page.locator('h2[id^="cat-"]').count()) === 7);
  await page.getByLabel('Search services').fill('logo'); await page.waitForTimeout(200);
  ok('services search filters', (await page.locator('a[href^="/services/branding/"]').count()) === 1);
  await page.goto(BASE + '/pricing'); await page.waitForSelector('h1');
  ok('pricing page: 80+ services, no invented prices, each says Request a quote', (await page.locator('text=/₹/').count()) === 0 && (await page.locator('text=Request a quote').count()) >= 80);
  await page.goto(BASE + '/services/wedding-invitations'); await page.waitForSelector('h1');
  ok('category page shows its services', (await page.locator('a[href^="/services/wedding-invitations/"]').count()) === 16);
  await page.locator('a[href^="/services/wedding-invitations/"]').first().click(); await page.waitForSelector('a[href^="/quote?service="]');
  ok('service detail has Order and Enquiry actions', (await page.locator('a[href*="intent=order"]').count()) === 1 && (await page.locator('a[href^="/quote?service="]').count()) === 3 && (await page.locator('a[href$="&own=1"]').count()) === 1);
  ok('service detail has WhatsApp and no Canva button', (await page.locator('[data-testid="design-in-canva"]').count()) === 0 && (await page.locator('a[href*="wa.me"]').count()) >= 1);
  await page.goto(BASE + '/services/nope/nothing'); await page.waitForSelector('text=was not found');
  ok('unknown service shows a friendly message', true);
  await page.context().close(); }
for (const old of ['/editor/marigold-evening', '/video-studio', '/template-library', '/templates', '/templates/marigold-evening']) {
  const page = await newPage(); await page.goto(BASE + old); await page.waitForSelector('h1');
  ok(`old editor link ${old} lands on services (no canvas, no editor)`, (await page.locator('canvas').count()) === 0 && /design and print/i.test(await page.locator('h1').innerText()));
  await page.context().close();
}
{ const page = await newPage(); await page.goto(BASE + '/portfolio'); await page.waitForSelector('h1');
  const before = await page.locator('article').count();
  const chips = page.locator('button', { hasText: /^(Invitation suite|Stationery identity)$/ });
  if (await chips.count()) { await chips.first().click(); await page.waitForTimeout(150); }
  ok('portfolio filter narrows the gallery', before > 0 && (await page.locator('article').count()) < before);
  await page.context().close(); }
{ // quote request: goes through submit-enquiry, no project, validated link, honeypot empty
  for (const mode of ['ok', 'down', 'reject']) {
    state.enquiryFn = mode === 'ok' ? 'up' : mode;
    const page = await newPage(); calls.length = 0;
    await page.goto(BASE + '/quote?service=hindu-wedding-invitations'); await page.waitForSelector('form[aria-label="Request a quote"]');
    await page.getByLabel('Your name').fill('Asha'); await page.getByLabel('Phone (WhatsApp)').fill('9876543210');
    await page.getByLabel('Your brief').fill('Names Asha and Ravi, 12 February, maroon and gold');
    await page.getByLabel('Design link (optional)').fill('https://drive.google.com/file/d/abc/view');
    await page.getByRole('button', { name: 'Send request' }).click(); await page.waitForTimeout(1500);
    const fn = calls.find(c => c.p === '/functions/v1/submit-enquiry'); const text = await page.locator('body').innerText();
    if (mode === 'ok') ok('quote request sent via submit-enquiry with link, no project, empty honeypot, success shown', !!fn && fn.body.projectId === null && fn.body.shareToken === null && fn.body.previewUrl === 'https://drive.google.com/file/d/abc/view' && fn.body.productId === 'hindu-wedding-invitations' && fn.body.website === '' && /request received/i.test(text));
    if (mode === 'down') ok('quote request: function down -> retry message, no direct insert, no success', !calls.some(c => c.p === '/rest/v1/enquiries' && c.m === 'POST') && /could not send your enquiry right now/i.test(text) && !/request received/i.test(text));
    if (mode === 'reject') ok('quote request: server refusal shown to customer', /too many enquiries/i.test(text) && !/request received/i.test(text));
    await page.context().close();
  }
  state.enquiryFn = 'up';
  const page = await newPage(); calls.length = 0;
  await page.goto(BASE + '/quote'); await page.waitForSelector('form');
  await page.getByLabel('Your name').fill('Asha'); await page.getByLabel('Phone (WhatsApp)').fill('9876543210'); await page.getByLabel('Your brief').fill('x'); await page.getByLabel('Design link (optional)').fill('http://insecure.example/x');
  await page.getByRole('button', { name: 'Send request' }).click(); await page.waitForTimeout(300);
  ok('quote request rejects a non-https design link before sending', /must start with https/i.test(await page.locator('body').innerText()) && !calls.some(c => c.p === '/functions/v1/submit-enquiry'));
  await page.getByLabel('Design link (optional)').fill(''); await page.getByLabel('Your brief').fill('');
  await page.getByRole('button', { name: 'Send request' }).click(); await page.waitForTimeout(200);
  ok('quote request needs a brief or a link', /tell us a little/i.test(await page.locator('body').innerText()));
  // own design: link and/or picture
  await page.goto(BASE + '/quote?own=1&service=hindu-wedding-invitations'); await page.waitForSelector('form[aria-label="Request a quote"]');
  ok('own-design page says so and offers a picture picker', /send us your design/i.test(await page.locator('h1').innerText()) && (await page.locator('[data-testid="design-picture"]').count()) === 1);
  await page.getByLabel('Your name').fill('Asha'); await page.getByLabel('Phone (WhatsApp)').fill('9876543210'); await page.getByLabel('Your brief').fill('Same as my old card');
  await page.getByRole('button', { name: 'Send request' }).click(); await page.waitForTimeout(200);
  ok('own-design needs a link or a picture', /link to your design, or a picture/i.test(await page.locator('body').innerText()));
  calls.length = 0;
  const PIXEL = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
  await page.setInputFiles('[data-testid="design-picture"]', { name: 'my-card.png', mimeType: 'image/png', buffer: PIXEL });
  await page.getByRole('button', { name: 'Send request' }).click(); await page.waitForTimeout(1500);
  const up = calls.find(c => c.p === '/functions/v1/upload-design'); const sent = calls.find(c => c.p === '/functions/v1/submit-enquiry');
  ok('picture is uploaded first (base64 jpeg), then the enquiry carries only its private path', !!up && typeof up.body?.image === 'string' && up.body.image.length > 20 && !up.body.image.startsWith('data:') && !!sent && sent.body.designFile === 'enquiry/3f2b8c1a-0d4e-4b7a-9c11-5e6f7a8b9c0d.jpg' && sent.body.productName.length > 0 && /request received/i.test(await page.locator('body').innerText()));
  await page.goto(BASE + '/quote'); await page.waitForSelector('form[aria-label="Request a quote"]');
  await page.setInputFiles('[data-testid="design-picture"]', { name: 'note.txt', mimeType: 'text/plain', buffer: Buffer.from('hello') });
  ok('a non-image file is refused with a clear message', /PNG, JPG or WebP/i.test(await page.locator('body').innerText()));
  await page.context().close(); }
{ const page = await newPage(); await page.addInitScript(() => { try { window.localStorage.setItem('__e2e_anon__', '1'); window.localStorage.removeItem('sb-mock-auth-token'); } catch {} }); await page.goto(BASE + '/admin'); await page.waitForTimeout(1200);
  ok('admin still asks a signed-out visitor to sign in (no studio data)', /sign in|log in|studio/i.test(await page.locator('body').innerText()) && (await page.locator('text=Design records').count()) === 0 && (await page.locator('input[type=password]').count()) === 1);
  await page.context().close(); }

console.log(`--- PASS: ${pass}  FAIL: ${fail}`); await browser.close(); server.close(); process.exit(fail ? 1 : 0);
