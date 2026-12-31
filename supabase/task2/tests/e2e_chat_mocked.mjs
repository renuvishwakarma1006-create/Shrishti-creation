// AI shopping assistant: launcher, cards, cart, checkout/enquiry forms, Hindi, mobile, offline, errors, admin section.
// The chat Edge Function is mocked here (its server rules are unit-tested in supabase/functions/chat/tests).
// Usage: node e2e_chat_mocked.mjs <dist-built-with-mock-env> (a build with VITE_CHAT_ASSISTANT=off never shows the button)
import { createRequire } from 'node:module';
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const { chromium } = createRequire('/opt/node-tools/node_modules/')('playwright');
const DIST = process.argv[2]; const PORT = 4603;
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.json': 'application/json' };
const srv = http.createServer((q, r) => { let f = path.join(DIST, q.url.split('?')[0]); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(DIST, 'index.html'); r.writeHead(200, { 'content-type': mime[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(PORT);
const BASE = `http://localhost:${PORT}`;
const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
let pass = 0, fail = 0; const ok = (n, c) => { (c ? pass++ : fail++); console.log((c ? 'PASS ' : 'FAIL ') + n); };
const browser = await chromium.launch();
const ADMIN = '00000000-0000-0000-0000-0000000000ad';
const TOKEN = 'a'.repeat(64);
const CARDS = [{ id: 'visiting-cards', title: 'Visiting cards', image: '', price: 'Rs 300', buyOnline: true, category: 'business-printing' }, { id: 'hindu-wedding-invitations', title: 'Hindu wedding invitations', image: '', price: 'Price on request', buyOnline: false, category: 'wedding-invitations' }];
const msg = (id, role, content, extra = {}) => ({ id, role, content, createdAt: new Date(Date.now() + Number(id.replace(/\D/g, '') || 0)).toISOString(), cards: [], payLink: null, handoff: false, enquiry: false, ...extra });

async function newPage({ lang = 'en', w = 1440, h = 900, mode = 'normal', admin = false } = {}) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h } }); const page = await ctx.newPage();
  const calls = []; const errors = []; page.calls = calls; page.errors = errors;
  await ctx.addInitScript((l) => { if (!localStorage.getItem('shrishti-lang')) localStorage.setItem('shrishti-lang', l); }, lang);
  if (admin) await ctx.addInitScript((id) => { localStorage.setItem('sb-mock-auth-token', JSON.stringify({ access_token: 'x.y.z', refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, user: { id, aud: 'authenticated', role: 'authenticated', email: 's@example.com', user_metadata: {}, app_metadata: {}, created_at: '2026-01-01T00:00:00Z' } })); }, ADMIN);
  page.on('pageerror', (e) => errors.push(e.message));
  let cart = { lines: [], itemCount: 0, onlineTotal: 0, allBuyOnline: false }; let n = 0;
  const state = () => ({ status: 'ai', cart, customer: { name: '', hasPhone: false } });
  await page.route('https://mock.supabase.co/**', async (route) => {
    const req = route.request(); const url = new URL(req.url()); const p = url.pathname;
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
    const reply = (status, body) => route.fulfill({ status, headers: { ...cors, 'content-type': 'application/json' }, body: JSON.stringify(body) });
    let body = null; try { body = req.postDataJSON(); } catch {}
    if (p === '/functions/v1/chat') {
      if (body.action === 'status') return reply(200, { enabled: mode !== 'disabled' });
      calls.push(body);
      if (mode === 'offline') return reply(200, { offline: true, message: 'The chat assistant is offline right now. Please use the WhatsApp button or send an enquiry, and the studio will reply.' });
      if (mode === 'error' && calls.filter((c) => c.action === 'send').length === 1) return reply(500, { error: 'Sorry, I could not answer that just now.', code: 'server-error' });
      if (body.action === 'history') return reply(200, { messages: [msg('m1', 'user', 'earlier question'), msg('m2', 'assistant', 'earlier answer'), msg('m3', 'owner', 'Hello from the studio')], ...state() });
      if (body.action === 'send') { n += 2; await new Promise((r) => setTimeout(r, 300)); return reply(200, { token: body.token ? undefined : TOKEN, messages: [msg(`m${n}`, 'user', body.message), msg(`m${n + 1}`, 'assistant', 'Here are some options from our catalogue.', { cards: CARDS })], ...state() }); }
      if (body.action === 'cart') {
        const priced = body.serviceId === 'visiting-cards';
        const others = cart.lines.filter((l) => l.serviceId !== body.serviceId);
        const line = body.op === 'remove' ? [] : [{ serviceId: body.serviceId, title: priced ? 'Visiting cards' : 'Hindu wedding invitations', quantity: body.quantity, unitPrice: priced ? 300 : null, lineTotal: priced ? 300 * body.quantity : null, buyOnline: priced }];
        const lines = [...others, ...line];
        cart = { lines, itemCount: lines.reduce((a, l) => a + l.quantity, 0), onlineTotal: lines.reduce((a, l) => a + (l.lineTotal ?? 0), 0), allBuyOnline: lines.length > 0 && lines.every((l) => l.buyOnline) };
        return reply(200, state());
      }
      if (body.action === 'checkout') { cart = { lines: [], itemCount: 0, onlineTotal: 0, allBuyOnline: false }; return reply(200, { messages: [msg('m90', 'assistant', 'Your order is created. Pay with the button below.', { payLink: `/pay/${'b'.repeat(64)}` })], ...state() }); }
      if (body.action === 'enquiry') return reply(200, { messages: [msg('m91', 'assistant', 'Your enquiry is sent to the studio.', { enquiry: true })], ...state() });
      return reply(400, { error: 'Unknown action.' });
    }
    if (p === '/rest/v1/admin_profiles') return reply(200, admin ? { id: ADMIN, email: 's@example.com', display_name: 'Studio', role: 'owner' } : []);
    if (p === '/rest/v1/chatbot_sessions') return reply(200, [{ id: 's1', status: 'human', lang: 'hi', customer_name: 'Ravi', customer_phone: '9876543210', enquiry_id: 'e1', order_id: null, message_count: 4, created_at: '2026-12-20T09:00:00Z', last_active_at: '2026-12-20T09:05:00Z' }]);
    if (p === '/rest/v1/chatbot_messages') { if (req.method() === 'POST') { calls.push({ ownerReply: body }); return reply(201, []); } return reply(200, [{ id: 'x1', role: 'user', content: 'Need 200 wedding cards', data: {}, created_at: '2026-12-20T09:00:00Z' }, { id: 'x2', role: 'assistant', content: 'Sure, I can send an enquiry.', data: { enquiry: true, cards: [{ id: 'w', title: 'Wedding card', price: 'Price on request' }] }, created_at: '2026-12-20T09:01:00Z' }]); }
    if (p === '/rest/v1/chatbot_settings') { if (req.method() === 'PATCH') { calls.push({ settings: body }); return reply(204, {}); } return reply(200, { enabled: false, model: 'claude-haiku-5-5', business_instructions: '', max_messages_per_session: 60, daily_token_limit: 2000000 }); }
    if (p.startsWith('/rest/v1/')) return reply(200, []);
    if (p.startsWith('/auth/v1/user')) return reply(200, { id: ADMIN, email: 's@example.com' });
    return reply(200, {});
  });
  return page;
}
const box = (page, sel) => page.locator(sel).first().boundingBox();
const overlap = (a, b) => a && b && !(a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y);

// 1. desktop flow: launcher, suggestions, cards, cart, checkout form, pay link
{ const page = await newPage(); await page.goto(BASE + '/'); await page.waitForSelector('[data-testid="chat-launcher"]');
  ok('launcher is visible and does not cover the WhatsApp button', !overlap(await box(page, '[data-testid="chat-launcher"]'), await box(page, 'a[aria-label="Contact on WhatsApp"]')));
  await page.click('[data-testid="chat-launcher"]');
  ok('panel opens with a welcome and suggested questions', /Namaste! I can help/.test(await page.locator('[data-testid="chat-panel"]').innerText()) && (await page.getByRole('button', { name: 'I need visiting cards for my shop' }).count()) === 1);
  await page.getByRole('button', { name: 'I need visiting cards for my shop' }).click();
  ok('typing indicator shows while waiting', await page.locator('[data-testid="chat-typing"]').isVisible());
  await page.waitForSelector('[data-testid="chat-card"]');
  ok('reply shows product cards with database prices', (await page.locator('[data-testid="chat-card"]').count()) === 2 && /₹300/.test(await page.locator('[data-testid="chat-cards"]').innerText()) && /Price on request/.test(await page.locator('[data-testid="chat-cards"]').innerText()));
  ok('the chat token is kept in this browser', (await page.evaluate(() => localStorage.getItem('shrishti-chat-token'))) === 'a'.repeat(64));
  ok('first message sent with the site language', page.calls[0].action === 'send' && page.calls[0].lang === 'en' && !page.calls[0].token);
  await page.locator('[data-testid="chat-card"]').first().getByRole('button', { name: 'Add' }).click();
  await page.waitForSelector('[data-testid="chat-cart"]');
  ok('cart strip shows the item and the online total', /Cart: 1 item\(s\) · ₹300/.test(await page.locator('[data-testid="chat-cart"]').innerText()));
  await page.getByRole('button', { name: 'More' }).click(); await page.waitForTimeout(200);
  ok('quantity can be raised from the cart', /Cart: 2 item\(s\) · ₹600/.test(await page.locator('[data-testid="chat-cart"]').innerText()) && page.calls.some((c) => c.action === 'cart' && c.op === 'set' && c.quantity === 2));
  await page.getByRole('button', { name: 'Buy online' }).click();
  const create = page.getByRole('button', { name: 'Create order' });
  await page.getByTestId('chat-form').getByLabel('Name', { exact: true }).fill('Asha'); await page.getByTestId('chat-form').getByLabel('Phone (WhatsApp)').fill('98765');
  ok('order button stays disabled until the phone has 10+ digits', await create.isDisabled());
  await page.getByTestId('chat-form').getByLabel('Phone (WhatsApp)').fill('98765 43210');
  ok('form explains the order is paid only after confirmation', /counts as paid only after the payment is confirmed/.test(await page.locator('[data-testid="chat-form"]').innerText()));
  await create.click(); await page.waitForSelector('[data-testid="chat-pay"]');
  ok('checkout shows a Pay now link to the private payment page', (await page.locator('[data-testid="chat-pay"] a').getAttribute('href')) === `/pay/${'b'.repeat(64)}`);
  ok('checkout call carried name, phone and the hidden field', page.calls.some((c) => c.action === 'checkout' && c.name === 'Asha' && c.phone === '98765 43210' && c.website === ''));
  // enquiry for an unpriced item
  await page.getByTestId('chat-input').fill('wedding cards please'); await page.keyboard.press('Enter'); await page.waitForTimeout(500);
  await page.locator('[data-testid="chat-card"]').nth(3).getByRole('button', { name: 'Add' }).click(); await page.waitForTimeout(300);
  ok('unpriced items offer only an enquiry, with an explanation', (await page.getByRole('button', { name: 'Buy online' }).count()) === 0 && /no fixed price yet/.test(await page.locator('[data-testid="chat-cart"]').innerText()));
  await page.getByRole('button', { name: 'Send as enquiry' }).click();
  await page.getByTestId('chat-form').getByLabel('Name', { exact: true }).fill('Ravi'); await page.getByTestId('chat-form').getByLabel('Phone (WhatsApp)').fill('9876543210'); await page.getByTestId('chat-form').getByLabel(/Anything the studio should know/).fill('200 cards, Hindi text');
  await page.getByRole('button', { name: 'Send enquiry' }).click(); await page.waitForTimeout(300);
  ok('enquiry confirmation is shown', /Enquiry sent to the studio\./.test(await page.locator('[data-testid="chat-messages"]').innerText()));
  await page.keyboard.press('Escape'); await page.waitForTimeout(150);
  ok('Escape closes the panel and the launcher returns', (await page.locator('[data-testid="chat-panel"]').count()) === 0 && (await page.locator('[data-testid="chat-launcher"]').count()) === 1);
  ok('no page errors', page.errors.length === 0);
  await page.context().close(); }

// 1b. switched off by the studio: no button at all
{ const page = await newPage({ mode: 'disabled' }); await page.goto(BASE + '/'); await page.waitForTimeout(1200);
  ok('no chat button while the studio has the assistant switched off', (await page.locator('[data-testid="chat-launcher"]').count()) === 0);
  await page.context().close(); }

// 2. reload restores the conversation (with a studio reply)
{ const page = await newPage(); await page.addInitScript((t) => localStorage.setItem('shrishti-chat-token', t), TOKEN);
  await page.goto(BASE + '/services'); await page.click('[data-testid="chat-launcher"]'); await page.waitForTimeout(400);
  const t = await page.locator('[data-testid="chat-messages"]').innerText();
  ok('earlier chat and the studio reply are loaded', /earlier question/.test(t) && /Hello from the studio/.test(t) && /studio/i.test(t) && page.calls[0].action === 'history' && page.calls[0].token === TOKEN);
  await page.context().close(); }

// 3. offline and error states
{ const page = await newPage({ mode: 'offline' }); await page.goto(BASE + '/'); await page.click('[data-testid="chat-launcher"]');
  await page.getByTestId('chat-input').fill('hello'); await page.keyboard.press('Enter'); await page.waitForTimeout(500);
  ok('offline: explains and offers WhatsApp, input disabled', /offline right now/.test(await page.locator('[data-testid="chat-panel"]').innerText()) && (await page.getByRole('link', { name: 'WhatsApp the studio' }).count()) >= 1 && await page.getByTestId('chat-input').isDisabled());
  await page.context().close(); }
{ const page = await newPage({ mode: 'error' }); await page.goto(BASE + '/'); await page.click('[data-testid="chat-launcher"]');
  await page.getByTestId('chat-input').fill('hello'); await page.keyboard.press('Enter'); await page.waitForTimeout(500);
  ok('server error shows a message with Try again and keeps the text', (await page.getByRole('button', { name: 'Try again' }).count()) === 1 && (await page.getByTestId('chat-input').inputValue()) === 'hello');
  await page.getByRole('button', { name: 'Try again' }).click(); await page.waitForSelector('[data-testid="chat-card"]');
  ok('Try again resends and succeeds', true);
  await page.context().close(); }

// 4. Hindi and mobile
{ const page = await newPage({ lang: 'hi', w: 390, h: 844 }); await page.goto(BASE + '/'); await page.waitForSelector('[data-testid="chat-launcher"]');
  ok('mobile: launcher does not cover the WhatsApp button', !overlap(await box(page, '[data-testid="chat-launcher"]'), await box(page, 'a[href*="wa.me"].fixed, a.fixed[href*="whatsapp"]')));
  await page.click('[data-testid="chat-launcher"]');
  const panel = await box(page, '[data-testid="chat-panel"]');
  ok('mobile: panel fills the screen', panel && panel.width >= 389 && panel.height >= 840);
  const t = await page.locator('[data-testid="chat-panel"]').innerText();
  ok('Hindi: welcome and suggestions are Hindi', /नमस्ते/.test(t) && /विज़िटिंग कार्ड/.test(t));
  const attrs = await page.evaluate(() => [...document.querySelectorAll('[data-testid="chat-panel"] [placeholder],[data-testid="chat-panel"] [aria-label]')].map((e) => e.getAttribute('placeholder') || e.getAttribute('aria-label')).join(' '));
  ok('Hindi: input placeholder and labels are Hindi', /[\u0900-\u097F]/.test(attrs) && !/Type your question/.test(attrs));
  await page.getByRole('button', { name: 'मुझे अपनी दुकान के लिए विज़िटिंग कार्ड चाहिए' }).click(); await page.waitForSelector('[data-testid="chat-card"]');
  ok('Hindi: message sent with lang hi, card title and price label in Hindi', page.calls.at(-1).lang === 'hi' && /विज़िटिंग कार्ड/.test(await page.locator('[data-testid="chat-cards"]').innerText()) && /कीमत पूछने पर/.test(await page.locator('[data-testid="chat-cards"]').innerText()));
  ok('mobile: no horizontal overflow', !(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)));
  await page.context().close(); }

// 5. admin section
{ const page = await newPage({ admin: true }); await page.goto(BASE + '/admin'); await page.waitForTimeout(1500);
  await page.getByRole('button', { name: /^AI assistant/ }).click(); await page.waitForTimeout(500);
  ok('admin lists chats with status and linked enquiry', /Ravi/.test(await page.locator('body').innerText()) && (await page.locator('[data-testid="assistant-session"]').count()) === 1);
  await page.locator('[data-testid="assistant-session"]').click(); await page.waitForSelector('text=Need 200 wedding cards');
  ok('transcript shows customer, assistant and what was shown', /Need 200 wedding cards/.test(await page.locator('[data-testid="assistant-transcript"]').innerText()) && /Enquiry saved/.test(await page.locator('[data-testid="assistant-transcript"]').innerText()));
  await page.getByLabel('Reply to the customer').fill('Namaste Ravi, we will call you.'); await page.getByRole('button', { name: 'Send reply' }).click(); await page.waitForTimeout(300);
  ok('owner reply is saved as an owner message', page.calls.some((c) => c.ownerReply && c.ownerReply.role === 'owner' && /Namaste Ravi/.test(c.ownerReply.content)));
  await page.getByRole('button', { name: 'Settings & knowledge' }).click(); await page.waitForSelector('[data-testid="assistant-enabled"]');
  ok('settings start with the assistant OFF and Haiku selected', !(await page.locator('[data-testid="assistant-enabled"]').isChecked()) && /Claude Haiku 5.5/.test(await page.locator('select').first().locator('option:checked').innerText()));
  ok('settings never ask for the API key', (await page.locator('input[type="password"]').count()) === 0 && /ANTHROPIC_API_KEY/.test(await page.locator('body').innerText()));
  await page.locator('[data-testid="assistant-enabled"]').check(); await page.getByRole('button', { name: 'Save settings' }).click(); await page.waitForTimeout(300);
  ok('switching on saves enabled=true', page.calls.some((c) => c.settings && c.settings.enabled === true));
  await page.context().close(); }

// 6. not shown inside admin
{ const page = await newPage({ admin: true }); await page.goto(BASE + '/admin'); await page.waitForTimeout(1200);
  ok('launcher is not shown on the admin dashboard', (await page.locator('[data-testid="chat-launcher"]').count()) === 0);
  await page.context().close(); }

console.log(`\n${pass} passed, ${fail} failed`); await browser.close(); srv.close(); process.exit(fail ? 1 : 0);
