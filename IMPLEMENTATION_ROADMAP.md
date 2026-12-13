# IMPLEMENTATION ROADMAP

Principles: additive migrations only; every phase ends with type-check, lint, build, tests, a commit, and a written report; **no production deploy or live migration without explicit approval** (a deploy of the already-approved Phase-1 UI is done and live).

## Key architectural decisions (need your sign-off at the phase where they bite)
1. **Move from hash routing to path routing** (`/products/wedding-cards`) with Vercel rewrites. Without this, per-product SEO is impossible. Impact: every internal link; old `/#/…` links must redirect (a small shim handles it).
2. **Server-side pricing** in a Postgres function / Edge Function; the browser total is display-only.
3. **Customer accounts via the existing Supabase Auth**; admin stays gated by `admin_profiles` (`is_studio_user()`). Anonymous token designs keep working and can be attached to an account on login.
4. **Canvas engine:** keep Fabric.js (already integrated, supports JSON documents, export, layers). Konva offers no advantage for this codebase.
5. **i18n:** lightweight typed dictionary (en/hi) + translatable DB columns (jsonb `name_i18n`).

## Phases

| Phase | Scope | DB changes (additive) | Approval gate |
|---|---|---|---|
| 1 ✅ | Audit (these documents) | none | — |
| 2 Foundation | Path router + 404, SEO head manager (per-route title/meta/canonical/OG), shared UI kit, error boundary, env docs, revoke extra grants, enquiry hardening via Edge Function, settings seed, `supabase/migrations/` structure | `website_settings` seed row; `revoke truncate…`; enquiry validation RPC/function | Migrations |
| 3 Catalogue & homepage | Subcategories, category/product SEO fields, images gallery, variants model, availability states, dynamic home sections from DB (featured/new/trending), portfolio+reviews tables and pages | `categories.parent_id,image,seo_*`; `product_images`, `product_variants`, `portfolio_items` columns, `reviews` | Migrations |
| 4 Accounts | Sign-up/login/reset/verify, profile, My designs/inquiries/saved, RLS per `auth.uid()` | `customer_profiles`, `saved_items`, `design_projects.owner_id` (+ RLS for owner) | Migrations, auth settings |
| 5 Design studio | Left asset library, uploads, backgrounds/elements/stickers, richer properties, PDF + hi-res export, mobile UX, template filters/tiers | `templates` metadata columns, `design_assets` use, `user_uploads` bucket policy | Migrations, storage |
| 5B Video studio (new) | In-browser video editor (trim/split, text overlays, images, music, aspect presets, MP4 export via ffmpeg.wasm), saved projects, templates for reels/ads; optional server rendering later | `video_projects`, `video_assets`, storage policy for `user-videos` | R8 decision; storage budget |
| 6 Business Solutions | 25 business types, kits, flow, business profile | `business_categories`, `template_business_categories` | Migrations |
| 7 Admin | Sidebar dashboard, analytics charts, orders, customers, reviews moderation, SEO manager, pricing rules UI, audit log | `orders`, `order_items`, `order_events`, `audit_log` | Migrations |
| 8 Pricing & automation | Rules engine + server validation, inquiry/order references, WhatsApp Cloud API (hardened), admin notifications | `price_rules`, `discounts`, `tax_rates`, `message_log` | Needs prices + WhatsApp credentials |
| 9 SEO & performance | Dynamic sitemap, JSON-LD, breadcrumbs, redirects, image optimisation, bundle budget, CWV report | `seo_pages` | — |
| 10 QA & handover | Unit/e2e tests, security review, deployment checklist, env docs, handover guide | — | Final production approval |
| Cross-cutting | Hindi/English (introduced in Phase 2 scaffolding, completed per phase), analytics events (Phase 3 onward, consent-gated) | `events`, `translations` | Migrations |

## Realistic effort
The full brief is a multi-month commercial platform. Phases 2–4 are roughly 3–4 weeks of focused engineering; 5–8 are the bulk. Work proceeds phase by phase with a working, deployable build after each.

## Immediate next steps (Phase 2 start)
1. Confirm the Jabalpur/Shujalpur question and path-routing decision.
2. Implement path router + SEO head manager + 404 (no DB change).
3. Prepare (not apply) the hardening migration: revoke extra grants, enquiry validation.
