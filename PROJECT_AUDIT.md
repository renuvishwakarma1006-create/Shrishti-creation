# PROJECT AUDIT — Shrishti Creation Point

Audit date: 2026-12-13. Method: read the repository, built and ran it, inspected the live Supabase project (read-only queries and the Supabase security advisor) and the GitHub/Vercel state. Nothing was assumed.

Status legend: **Working** · **Partial** (works, incomplete) · **Not implemented** · **Needs improvement** · **Broken**

## 1. Stack (actual)

| Layer | What exists |
|---|---|
| Frontend | React 18 + TypeScript + Vite 7, Tailwind 3 (empty config, hard-coded hex colours), lucide-react. ~8,700 lines in `src/`. |
| Routing | Custom router. **Phase 2 change (local, not yet deployed):** History-API clean URLs (`/products/...`) with a shim that rewrites old `/#/...` links; `vercel.json` rewrites. Live site still serves hash URLs until deployed. |
| Editor | Fabric.js 7 (`src/components/DesignEditor.tsx`, 958 lines). |
| Data layer | `src/lib/catalogService.ts` (all DB access) + `src/lib/store.tsx` (React context). Falls back to built-in **sample data + localStorage** when Supabase env vars are absent. |
| Backend | Supabase project `qpexxmnkdcfgsfonjilz` (Mumbai, Postgres 17). Auth, Postgres, Storage, Edge Functions. |
| Edge Functions in repo | `design-preview` (deployed, live), `whatsapp-ack` (**not deployed**, no secrets). |
| Hosting | Vercel project `shrishti-creation`, auto-deploys from `main` (verified: deployment succeeded on last push). No `vercel.json`. |
| Source control | GitHub `renuvishwakarma1006-create/Shrishti-creation`; `main` = `f21524b`; work branch `claude/nifty-newton-ven6wg` (identical); stale branch `claude/elegant-einstein-8ieljd`. 18 commits on main. Working tree clean. |
| Tests | No unit-test framework in the app. Tests that exist: SQL suite (81), Edge Function handler (14), two Playwright e2e scripts (`supabase/task2/tests`). Lint: 0 errors / 16 warnings. Type-check and build pass. |

## 2. Live data reality (important)

The public site reads the **live database**. Live contents:

| Table | Rows | Note |
|---|---|---|
| categories | 11 | 10 seeded + 1 test category (`cat-94ffc2`) |
| products | 6 | 5 seeded + 1 test product (`wedding-cards-vhvhgcgi`) |
| product_print_options | 26 | |
| templates | 1 | `template-b5022a` |
| portfolio_items | **0** | live portfolio is empty |
| website_settings | **0** | settings come from code defaults |
| design_projects | 24 | real/test customer designs — **must be preserved** |
| design_assets | 5 | |
| enquiries | 5 | all status `new` |
| admin_profiles / auth.users | 1 / 1 | one owner account |

The 182-product / 9-template catalogue seen in development is **sample fallback data in the frontend**, not what customers see live. Live customers currently see only 6 products and 1 template. This is the single biggest content gap.

## 3. Feature inventory

### Public site
| Feature | Status | Notes |
|---|---|---|
| Home page | Needs improvement | Rebuilt in Phase 1 UI work (3D hero, services marquee, stats). Sections use sample data when DB is small; testimonials are flagged placeholders. |
| Header/footer/nav, mobile menu | Working | Sticky header, WhatsApp button, "Studio login". No search, language selector, account menu or cart/inquiry indicator. |
| Categories / subcategories | Partial | Flat `categories` table only. **No subcategories**, no category images, SEO fields or reordering UI beyond `sort_order`. |
| Products list / detail | Working | Search + category filter. Print-option chips are selectable and feed the WhatsApp message. **No variants, prices, images gallery, SEO fields, stock status beyond active/inactive.** |
| Templates gallery / detail | Partial | Category filter only. Missing: business category, style/language/orientation/size filters, price tiers, popularity, sorting. |
| Portfolio | Partial | Gallery with filters. Live table empty; sample items shown when absent. No descriptions, before/after, dates. |
| About / Contact / FAQ / Privacy / Terms | Working | Content is generic but accurate; some copy should be reviewed by the owner. |
| 404 page | Partial | A 'page not found' screen exists; now marked `noindex`. HTTP status stays 200 (single-page app); true 404 status needs pre-rendering (Phase 9). |
| Reviews / ratings | **Not implemented** | Home shows clearly-labelled placeholder testimonials. |
| Business Solutions section | **Not implemented** | |
| Hindi / English | **Not implemented** | All strings hard-coded in English. |
| Customer sign-up / login / dashboard | **Not implemented** | Only a studio (admin) login exists. |
| Pricing / quote engine | **Not implemented** | No prices anywhere. Enquiry only. |
| Orders / payments | **Not implemented** | No order table, no payment integration. |
| Analytics (views, popularity) | **Not implemented** | |
| Recommendation / "trending" | **Not implemented** | "Featured" flag only. |

### Design studio (Fabric.js)
| Feature | Status |
|---|---|
| Open template, edit locked/unlocked elements | Working |
| Add text / image / shapes / lines / background | Working |
| Move, resize, rotate, duplicate, delete | Working |
| Colours, fonts, size, alignment, opacity | Working (small font list) |
| Layer ordering | Partial |
| Undo / redo, zoom, guides (bleed/trim/safe) | Working |
| Save design (token-secured) and reopen | Working (anonymous, by share link only; not tied to an account) |
| Preview + "Continue to enquiry" | Working (sample-mode e2e passes) |
| Export | Partial — PNG/print file download; **no PDF**, no resolution choices |
| Left sidebar asset library (stickers, backgrounds, "Business assets", "Recently used", "My designs") | Not implemented |
| Editor on phones | Needs improvement (stacked layout exists; not production-tuned) |

### Admin dashboard (`/#/admin`, email + password via Supabase Auth)
Tabs: Overview, Products, Categories, Templates, Portfolio, Enquiries, Designs, Settings.
| Feature | Status |
|---|---|
| Secure sign-in, owner/designer role check | Working (`is_studio_user()` + RLS) |
| CRUD products / categories / templates / portfolio | Working (live-tested earlier; image upload is URL-based) |
| Enquiry list + status | Working (statuses new/review/quoted/closed) |
| Designs list + preview | Working |
| Settings (contact, hours, Instagram) | Working but **table empty**; code defaults used |
| Charts / analytics / orders / customers / reviews / SEO / pricing / audit log | **Not implemented** |
| Image uploads to Storage | Not implemented in UI (URL only) |

### Integrations
| Integration | Status |
|---|---|
| WhatsApp click-to-chat (`wa.me`) | Working |
| WhatsApp Cloud API auto-reply (`whatsapp-ack`) | **Not deployed**; needs secrets. Code is client-invoked with `Access-Control-Allow-Origin: *` and **no authorisation** — deploying as is would let anyone use the studio's number to message arbitrary phones. Must be hardened first. |
| n8n | Not present |
| Payment gateway | Not present (handover mentions Razorpay as a future item) |
| Google Search Console | Verification file present |

## 4. Security posture (live, after Task 2)

Good: RLS enabled on every table; studio-only access to `design_projects`, `design_assets`, `design-previews`, `design-documents`; token-gated RPCs; Edge Function with origin allow-list and magic-byte checks; service-role key never in frontend.

Open items:
1. `enquiries` accepts anonymous inserts with `with check (true)` — no rate limit, no size/shape validation → **spam / junk risk**.
2. `anon` and `authenticated` hold `TRUNCATE`, `TRIGGER`, `REFERENCES` on public tables (Supabase defaults). PostgREST does not expose TRUNCATE, so exploitability is low, but they should be revoked.
3. Supabase Auth: leaked-password protection **disabled** (dashboard setting).
4. Public sign-ups are enabled by default; today there are no customers, so any sign-up would simply be a non-admin user. Must keep `is_studio_user()` as the only admin gate when customer accounts are added.
5. `whatsapp-ack` hardening (above).
6. Security advisor: remaining WARNs are the intentional token RPCs and `is_studio_user` (needed by RLS).

## 5. SEO / performance (current)

- **Hash routing means Google sees essentially one page.** Per-product/category URLs (`/#/products/x`) are not separately indexable. The sitemap lists only `/`.
- One static `<title>`/description in `index.html`; no per-page meta, canonical, Open Graph per page, JSON-LD or breadcrumbs; no 404.
- `robots.txt` allows all; sitemap minimal.
- Fonts are self-hosted (good). Initial JS ~380 kB (116 kB gzip); editor and admin are code-split.
- All imagery is generated SVG mockups (placeholders); no real photography.

## 6. Business information on record

From `src/data/site.ts` (preserved, unchanged): studio name Shrishti Creation Point; proprietor Manoj Vishwakarma; phone/WhatsApp 8435307499; email ShrishtiCreation99@gmail.com; address Shri Nagar Colony, **Shujalpur mandi, Madhya Pradesh**; Instagram @shrishti_creation_sjp; hours Mon–Sat 10:00–19:00.

**Discrepancy to resolve:** the master prompt targets *Jabalpur* searches; every business record says *Shujalpur*. Local SEO must use the verified address; Jabalpur targeting needs the owner's confirmation (service area vs. address).

## 7. Summary verdict

Solid, secure foundation (catalogue, editor, token-secured designs, admin CRUD, hardened DB). The requested platform features — pricing, orders, customer accounts, reviews, business solutions, analytics, i18n, real SEO — **do not exist yet** and require new tables, new Edge Functions and a routing change. See `FEATURE_GAP_ANALYSIS.md` and `IMPLEMENTATION_ROADMAP.md`.
