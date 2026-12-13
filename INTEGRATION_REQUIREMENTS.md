# INTEGRATION REQUIREMENTS — what is needed from the owner

Nothing below will be invented. Items marked 🔴 block that feature; 🟡 improve it.

## Business information
- 🔴 **Service area / city for SEO.** Records say Shujalpur mandi, Madhya Pradesh. The brief asks for Jabalpur. Confirm: is the studio physically in Shujalpur and serving Jabalpur, or should the address change? (No address will be altered without confirmation.)
- 🔴 **Prices:** base price per product, size/paper/finish surcharges, quantity slabs, design/customisation fees, urgent-order surcharge, delivery charges, discounts.
- 🔴 **Tax:** GST registration status/number, rate(s), whether prices are tax-inclusive.
- 🟡 Production time per product; delivery areas.
- 🟡 Real project photos, logos, owner photo and testimonials (with customers' permission).

## WhatsApp (automation)
- 🔴 A **WhatsApp Business Platform (Cloud API)** account with the studio number verified in Meta Business Manager.
- 🔴 `WHATSAPP_TOKEN` (permanent system-user token) and `WHATSAPP_PHONE_NUMBER_ID` — set as **Supabase Edge Function secrets**, never in the frontend.
- 🔴 Approved **message templates** (inquiry received, order confirmed, payment received, status update) — submitted in Meta; approval takes time.
- 🟡 Admin notification number(s); customer-consent wording on the enquiry form.
- Alternative: an approved BSP (Twilio, Gupshup, etc.) — account + keys.

## Payments
- 🔴 Choose a gateway (Razorpay is the usual India choice): merchant account, KYC, **key id (public)** and **key secret + webhook secret (Edge Function secrets only)**.
- Until then orders can be created as "payment pending / pay on confirmation".

## Email (verification, reset, notifications)
- 🟡 Supabase's built-in email is rate-limited; production needs SMTP (e.g. Resend/SES/Brevo) or a Supabase custom SMTP config, plus sender domain DNS (SPF/DKIM).

## Supabase / Vercel
- 🔴 Approval for each migration (a written plan and rollback accompany every one).
- 🟡 Enable leaked-password protection (Auth → Passwords).
- 🟡 Decide whether public customer sign-up is open or invite-only.
- 🟡 If a custom domain is used: domain name (adds to the Edge Function origin allow-list and sitemap/canonicals).
- 🔴 Vercel: confirm production branch is `main` (observed working) and whether a custom domain should become canonical.

## Analytics / SEO
- 🟡 Google Search Console is verified; share the property if Sitemap submission is needed. Optional: Google Business Profile for local SEO (owner-controlled).
- Consent text for analytics cookies/events.

## n8n (optional)
- Instance URL + webhook credentials if workflow automation is wanted (e.g. enquiry → Sheets/CRM). Not required for core features.
