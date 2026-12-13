# REQUIREMENT REQUESTS

Everything I need from you, in priority order. Nothing here is a secret to paste into chat — secrets go **only** into the dashboard fields named below. Development continues on everything that does not depend on an item; each item says what stays blocked.

Legend: 💲 = paid/usage-based · 🆓 = free. "Plan" facts change; confirm on the linked pricing page before paying.

---
## R1 — WhatsApp Business Platform (Cloud API)  🆓 to set up · 💲 per business-initiated conversation
- **Why:** real automatic replies and admin notifications (not a `wa.me` link).
- **Blocks:** WhatsApp automation (Phase 8). Everything else proceeds.
- **Official site:** https://business.whatsapp.com/products/business-platform
- **Dashboard:** https://developers.facebook.com/apps/ (Meta for Developers) and https://business.facebook.com/settings (Meta Business Settings)
- **Steps:**
  1. Business Settings → create/choose your **Business portfolio**; start **Business Verification** (Security centre → Start verification) — needs your business documents.
  2. developers.facebook.com/apps → **Create app** → type **Business** → add product **WhatsApp**.
  3. WhatsApp → **API Setup** → **Add phone number**. ⚠️ A number registered in the normal WhatsApp/WhatsApp Business *app* must be removed from it (or use a new number) before it can run on the Cloud API — do not do this to 8435307499 without deciding; a spare number is safest.
  4. Business Settings → Users → **System users** → Add → role Admin → **Generate token** with permissions `whatsapp_business_messaging` and `whatsapp_business_management` (never-expire).
  5. WhatsApp → **Message templates** → create templates: inquiry-received, order-confirmed, payment-received, status-update (category *Utility*), submit for approval.
- **Credentials to give (as Supabase Edge Function secrets, not chat):** `WHATSAPP_TOKEN` (system-user token) and `WHATSAPP_PHONE_NUMBER_ID` (API Setup page, "Phone number ID").
- **Where to paste:** Supabase dashboard → project `qpexxmnkdcfgsfonjilz` → Edge Functions → **Secrets** → Add new secret. (https://supabase.com/dashboard/project/qpexxmnkdcfgsfonjilz/functions/secrets — if the path differs, open Edge Functions → Secrets.)

## R2 — Payment gateway (recommended: Razorpay)  🆓 signup · 💲 per-transaction fee
- **Why:** online payment for orders. **Blocks:** payment step only; orders can run as "pay on confirmation" without it.
- **Official site / pricing:** https://razorpay.com · https://razorpay.com/pricing/
- **Dashboard:** https://dashboard.razorpay.com/signup
- **Steps:** sign up → complete **KYC** (PAN, bank account, business details; GST if registered) → stay in **Test Mode** first → Account & Settings → **API Keys** → **Generate Test Key** → later **Live Key** → Account & Settings → **Webhooks** → add URL (I will give you the Edge Function URL) and set a **webhook secret**.
- **Credentials (Supabase Edge Function secrets):** `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`. The Key **ID** may appear in the frontend; the secrets never.
- **Alternative:** tell me if you prefer Cashfree/PayU/Stripe.

## R3 — Email sending for sign-up verification, password reset, notifications  🆓 tier available (Resend) · 💲 beyond it
- **Why:** Supabase's built-in email is heavily rate-limited and not for production. **Blocks:** customer accounts at scale (Phase 4).
- **Site / dashboard:** https://resend.com · https://resend.com/api-keys
- **Steps:** create account → Domains → **Add domain** → add the DNS records (SPF/DKIM) at your domain registrar → API Keys → **Create API key** (Sending access).
- **Then in Supabase:** Dashboard → Authentication → **SMTP Settings** → enable custom SMTP → host `smtp.resend.com`, port 465, user `resend`, password = the API key. (Menu names may differ slightly: Authentication → Emails/SMTP.)
- **Needs:** a domain you control (see R5).

## R4 — Supabase Auth: leaked-password protection  💲 (Pro plan or higher — please confirm on the page)
- **Why:** rejects passwords found in breach lists (security advisor warning). **Blocks:** nothing.
- **Docs:** https://supabase.com/docs/guides/auth/password-security
- **Where:** Dashboard → Authentication → (Sign In / Providers → Email, or Policies/Password settings) → enable **"Prevent use of leaked passwords"**; also set **minimum length 8+**.
- **Also decide:** keep public sign-up open (needed for customer accounts) — yes/no.

## R5 — Custom domain (optional but recommended for local SEO)  💲 domain ~annual fee
- **Why:** a real domain (e.g. shrishtiprint.in) improves trust and SEO; required for R3 sender domain. **Blocks:** nothing (the `.vercel.app` address works).
- **Where:** buy at any registrar, then Vercel → Project `shrishti-creation` → Settings → **Domains** → **Add**. https://vercel.com/shrishti-creation-point/shrishti-creation/settings/domains
- **Tell me the domain** and I will add it to the Edge Function origin allow-list, canonical URLs and sitemap.

## R6 — n8n (already connected, currently empty)  🆓/💲 per your n8n plan
- **Finding:** your n8n instance has **0 workflows and 0 credentials**.
- **Use:** optional glue (enquiry → Google Sheet/CRM, daily summary). Core flows (WhatsApp, pricing, orders) run in Supabase Edge Functions, so n8n is *not* required.
- **If you want it:** n8n → Credentials → **Create credential** → *Supabase API* → Host `https://qpexxmnkdcfgsfonjilz.supabase.co`, **Service Role Secret** (Supabase → Project Settings → API Keys → `service_role`). ⚠️ Keep it only inside n8n.

## R7 — Business decisions (no account needed)
| Question | Why |
|---|---|
| Studio is in **Shujalpur**; your brief targets **Jabalpur**. Service area, address, or both? | Local SEO must use verified data |
| Product prices, size/paper/finish extras, quantity slabs, design fee, urgent fee, delivery | Pricing engine numbers |
| GST registered? GSTIN, rate, prices inclusive or exclusive? | Tax rules & invoices |
| Real photos of your shop/work, owner photo, logo files | Portfolio & trust (no stock/fake content) |
| Customer testimonials (with permission) | Reviews |
| Open or invite-only customer sign-up? | Accounts |

### R7a — Business location: ✅ CONFIRMED by owner (Shri Nagar Colony, Shujalpur Mandi, Madhya Pradesh 465333). Local SEO enabled on the dev branch. Still useful for a Google Business Profile (R10): service-area towns, if any beyond Shujalpur.

## R11 — Supabase Auth settings for customer accounts  🆓 (you change them in the dashboard; I cannot)
Customer sign up / login is built and tested on the dev branch. To make it work on the live site you need to set these in **Supabase dashboard → project `qpexxmnkdcfgsfonjilz` → Authentication** (menu names can differ slightly):
1. **URL Configuration → Site URL:** `https://shrishti-creation.vercel.app`
2. **URL Configuration → Redirect URLs → Add:** `https://shrishti-creation.vercel.app/**` and, if you want to test previews, `https://*-shrishti-creation-point.vercel.app/**`. Without this, confirmation and reset emails send people to the wrong page.
3. **Sign In / Providers → Email:** keep **Email** enabled and **Confirm email ON** (recommended; the site handles both settings).
4. **Password length:** set the minimum to **8** (the site already enforces 8 + a letter + a number).
5. Email delivery: Supabase's built-in sender is heavily rate-limited, fine for testing only; see R3 (custom SMTP) before real customers.
6. Optional, free: **Attack Protection → CAPTCHA** (Cloudflare Turnstile or hCaptcha). Tell me if you enable it and I will add the widget (needs the site key).
7. R4 (leaked-password protection) applies here too.
What stays blocked without 1–2: confirmation and password-reset links will not return customers to the site correctly. Studio admin login is unaffected.

## R8 — Video-editing studio (new scope)  decision needed
- **Options:** (a) **In-browser** editor (trim, text, music, export) using open-source ffmpeg.wasm — 🆓, no server cost, limited by user device; (b) **server rendering** (e.g. Shotstack/Creatomate) — 💲 per minute rendered, better for heavy/long videos.
- **Storage:** video needs Supabase Storage space; free plan has small per-file limits — check **Project Settings → Billing**. https://supabase.com/pricing
- **Default if you don't answer:** (a) in-browser, short clips.

## R9 — Photography (optional)  🆓
- Free stock photos can come from Pexels (https://www.pexels.com/api/ → "Your API Key") — requires allowing `api.pexels.com`/`images.pexels.com` in this environment. Your own photos are better; upload them anywhere and I will optimise and place them.

## R10 — Search presence (optional)  🆓
- Google Search Console (already verified): submit the sitemap after deploy — Search Console → Sitemaps → add `sitemap.xml`.
- Google Business Profile for local SEO: https://www.google.com/business/ (owner must verify the address).

---
### How to hand over a credential safely
Never paste secrets in chat or commit them. Put them in the dashboard field named above and reply "R1 done". If a service supports it, I will use the in-session secure credential form instead.
