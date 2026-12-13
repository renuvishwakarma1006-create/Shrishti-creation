# FEATURE GAP ANALYSIS

Requested feature (master prompt section) vs. what exists. Effort: S ≤ 1 day · M 2–4 days · L 1–2 weeks · XL > 2 weeks (single engineer).

| # | Requested | Current state | Gap | Effort |
|---|---|---|---|---|
| 3 | Premium homepage, dynamic sections from DB | UI rebuilt; sections read `featured` and static ordering | Needs popularity/new/tier data (analytics + price tiers); live DB has only 6 products | M |
| 4 | Category + subcategory system, reorder/hide/delete, SEO fields | Flat categories, `sort_order`, active/inactive | Add `parent_id`, image, SEO title/description, i18n names; admin reorder UI; safe delete (block if products exist) | M |
| 5 | Advanced products: variants, pricing, discounts, tax, stock, images, SEO | Name/description/category/image/tags/sizes/paper/finish/min qty/featured/status | New tables: `product_variants`, `product_images`, `price_rules`, `discounts`, `tax_rates`; admin UI | XL |
| 6 | Canva-style studio | Fabric editor with 3-pane layout, core tools | Left asset library (uploads, backgrounds, elements, stickers, recent), richer properties (shadow, border, spacing), PDF/high-res export, mobile UX, multi-page not requested | XL |
| 6 | Template metadata (business category, style, language, orientation, size, tier, popularity) and filters | category, style only | New columns + filters + sorting + admin upload UI; thousands of templates are a content task, not code | L |
| 7 | Business Solutions (25 business types, kits, 12-step flow) | None | New `business_categories`, template ↔ business link, landing + kit pages, saved business profile | L |
| 8 | Portfolio with galleries, before/after, dates, related products | Basic grid; table empty | Extend table, admin upload to Storage, lightbox | M |
| 9 | Reviews + moderation | None (placeholders) | `reviews` table, verification rule (needs orders or enquiry link), admin moderation, homepage block, JSON-LD only with real data | M |
| 10 | Customer auth + dashboard | Admin-only login | Sign-up/login/reset/verify UI, `customer_profiles`, link designs/enquiries/orders to `auth.uid()`, RLS per user, migrate anonymous token designs on login | L |
| 11 | Admin dashboard: charts, orders, customers, reviews, SEO, pricing, audit logs | 8 tabs, CRUD, no analytics | New tabs and data; charts library or SVG | XL |
| 12 | Server-validated pricing engine | None | Rules tables + Postgres function / Edge Function; **must be server-side**; admin rule editor | L |
| — | Orders & payment | None | `orders`, `order_items`, status history, payment status; gateway choice and keys required | XL |
| 13 | WhatsApp Cloud API automation | `whatsapp-ack` code (undeployed, unauthenticated) | Harden, approved templates, webhook for status, admin notifications, consent logging; **needs Meta credentials** | L |
| 14 | Analytics (views, opens, saves, exports, conversions) | None | `events` table with insert-only RLS, batching, privacy/consent, dashboards | L |
| 15 | Hindi + English | None | i18n layer, string extraction, DB translation columns, Devanagari font, language switch | L |
| 16 | Technical + local SEO, structured data, performance | Static meta, tiny sitemap, hash routes | ~~Path-based routing, per-route meta/canonical/OG, LocalBusiness + Product JSON-LD, static sitemap~~ **done locally (Phase 2)**; remaining: DB-driven sitemap, breadcrumbs, redirects, pre-rendering/true 404 status, performance report | L |
| 17 | Security: audit logs, rate limiting, validation, spam prevention | RLS + token RPCs | Audit log table/triggers, enquiry validation/rate limit via Edge Function, revoke extra grants | M |
| 18 | Responsive + accessibility | Responsive pages; editor weaker on phones | Full QA pass, a11y audit | M |
| 19 | Testing | SQL + handler + 2 e2e | App unit tests, broader e2e, CI | M |

## Dependencies the owner must supply (cannot be invented)
See `INTEGRATION_REQUIREMENTS.md`.

## What should NOT be built blindly
- **Prices:** the studio's real rates, slabs, tax (GST) rules and delivery charges. The engine can be built; the numbers must come from the owner.
- **"Large template library":** code can store and serve templates; the templates themselves must be designed/uploaded. No claim of a Canva-sized library will be made.
- **Reviews and portfolio:** only real, admin-uploaded/verified content.
