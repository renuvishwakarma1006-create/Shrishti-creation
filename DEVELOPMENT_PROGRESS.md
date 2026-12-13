# DEVELOPMENT PROGRESS (resume file)

Last updated: 2026-12-13 · Work branch: `claude/nifty-newton-ven6wg` (= `foundation/clean-urls-seo`) · Production (`main`): Phase-1 UI only.

## Operating rules in force
- Develop on dev branches; preview deployments allowed. **No production deploy, no merge to `main`, no live DB migration without explicit approval.**
- Migrations: additive, reversible, tested locally, prepared in `supabase/migrations/`, applied only after approval.
- No secrets in code or chat. Requests for access are logged in `REQUIREMENT_REQUESTS.md`.

## Done
| # | Item | State |
|---|---|---|
| 1 | Audit documents (5) | ✅ committed |
| 2 | Clean URLs + legacy `/#/` redirects + `vercel.json` | ✅ tested, on preview |
| 3 | Per-page SEO (title/description/canonical/OG/JSON-LD), sitemap, robots | ✅ 201 indexable pages, 0 duplicates |
| 4 | Migration 001 (privilege hardening + settings seed) + rollback | ✅ written, tested on scratch Postgres, **not applied** |
| 5 | Requirement requests R1–R10 | ✅ written |

## Verified environments
- Vercel project `shrishti-creation` (prj_CwAg3tNuOGOf5tFwZdMVxXoOflEZ): production = `f21524b`; preview of this branch is READY (deployment protection requires Vercel login to open previews).
- Supabase `qpexxmnkdcfgsfonjilz`: Task 2A + 2B applied and verified; `design-preview` function live; security advisor: only intentional WARNs + leaked-password (R4).
- n8n: connected, **empty** (0 workflows, 0 credentials).

## Next (in order, resume here)
1. Enquiry hardening: Edge Function `submit-enquiry` (validation, size caps, honeypot, per-IP throttle) + frontend switch; prepare migration 002 to drop the open insert policy *after* deploy. (No external dependency.)
2. Phase 3 migrations (prepared, unapplied): `categories.parent_id/image/seo_*`, `product_images`, `product_variants`, `reviews`, `portfolio_items` columns, `events`.
3. Catalogue admin UI: subcategories, SEO fields, reorder, safe delete.
4. Homepage dynamic sections from DB (featured/new/trending via events).
5. Phase 4 accounts (needs R3 for production email; can build with Supabase default email in test).
6. Phase 5 design studio upgrades; Phase 6 Business Solutions; Phase 7 admin dashboard; Phase 8 pricing engine (needs R7 numbers), WhatsApp (needs R1), payments (needs R2); Phase 9 SEO/perf; Phase 10 QA.
7. NEW: video-editing studio (see roadmap Phase 5B; decision R8).

## Blocked on owner (does not stop other work)
R1 WhatsApp · R2 payments · R3 SMTP · R4 password protection · R5 domain · R7 prices/GST/location · R8 video approach.
