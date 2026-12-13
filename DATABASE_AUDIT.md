# DATABASE AUDIT — Supabase `qpexxmnkdcfgsfonjilz` (Postgres 17, Mumbai)

Read-only inspection performed 2026-12-13. No data was changed by the audit.

## Tables (all RLS-enabled)

| Table | Rows | Purpose | Key constraints |
|---|---|---|---|
| categories | 11 | Product categories (flat) | PK id(text); status in (active, inactive); `sort_order` |
| products | 6 | Catalogue | FK category_id; arrays for sizes/paper_types/finishes/tags; `min_quantity`; featured; status active/inactive |
| product_print_options | 26 | Per-product print questions | FK product_id; kind in (quantity, choice, text) |
| templates | 1 | Editable templates | `elements` jsonb; canvas/print size, bleed, fonts |
| design_projects | 24 | Customer saved designs | unique `share_token`; `document` jsonb (up to ~12.8 MB each); status draft/ready |
| design_assets | 5 | Files tied to a design | FK project_id |
| enquiries | 5 | Customer enquiries | FK project_id (nullable); status new/review/quoted/closed; `quantity` is **text** |
| admin_profiles | 1 | Studio staff | FK auth.users; role owner/designer |
| website_settings | **0** | Business settings | single row id `default` |
| portfolio_items | **0** | Portfolio | id, title, type, image, status, sort_order |

Triggers: `*_touch` on categories, products, templates, design_projects (`touch_updated_at`, now with a fixed search_path).

Functions: `is_studio_user()` (SECURITY DEFINER, used by every studio policy), `get_design_project_by_token`, `get_design_preview_by_token`, `save_design_project` (token-gated, anon-executable by design), `rls_auto_enable` (event trigger helper; public EXECUTE revoked), `touch_updated_at`.

## Row-level security (current)

- Catalogue tables (categories, products, templates, portfolio_items, product_print_options, website_settings): public SELECT of active rows; write only `is_studio_user()`.
- `enquiries`: **anonymous INSERT allowed with `check (true)`**; SELECT/UPDATE/DELETE studio-only.
- `design_projects`, `design_assets`: **studio-only** (anon has no privileges). Customers use the token RPCs.
- `admin_profiles`: read own or studio; write studio.
- Storage: `public-assets` public read, studio write; `design-previews` and `design-documents` private, studio-only; customers reach previews only through the `design-preview` Edge Function (service role).

## Findings

| # | Severity | Finding | Recommendation |
|---|---|---|---|
| 1 | Medium | `enquiries` anonymous insert has no validation or rate limit | Route inserts through an Edge Function (validation, size caps, captcha/rate limit) or add a CHECK-constrained RPC; then drop the open policy |
| 2 | Low | `anon`/`authenticated` hold TRUNCATE/TRIGGER/REFERENCES on public tables | `revoke truncate, trigger, references` (reversible) |
| 3 | Low | `enquiries.quantity` is text; no numeric/price columns | Add `quantity_int`, `quote_amount`, `reference` (additive) |
| 4 | Low | Leaked-password protection disabled (Auth setting) | Enable in dashboard (owner action) |
| 5 | Info | Test rows exist (`cat-94ffc2`, `wedding-cards-vhvhgcgi`) | Owner decides whether to keep |
| 6 | Info | `website_settings` and `portfolio_items` empty → site uses code defaults / samples | Seed `website_settings` from current defaults (additive) |
| 7 | Info | No `customer_profiles`, `orders`, `reviews`, `events`, `audit_log`, `translations` | See roadmap — all additive tables |
| 8 | Info | `schema.sql` / `migration.sql` in repo predate the Task 2 changes | Add `supabase/migrations/` with ordered, reversible files (Task 2 files stay in `supabase/task2/`) |

## Migration rules for all future work
1. Additive only (new tables/columns/functions); no DROP/TRUNCATE/DELETE of existing data.
2. Each migration ships with a rollback script and a before/after fingerprint (pattern in `supabase/task2/`).
3. Applied only after explicit owner approval; data backed up first (export of `design_projects`, `enquiries`, `design_assets`, storage object list).
4. Tested locally on a disposable Postgres, then verified on live inside rolled-back transactions.
5. No backslash, tilde or asterisk characters in live SQL (copy/paste safety).
