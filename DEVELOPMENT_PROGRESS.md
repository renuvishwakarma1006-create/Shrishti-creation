# DEVELOPMENT PROGRESS (resume file)

## MASTER TRANSFORMATION (2026-12-13): stage table
| Stage | State |
|---|---|
| 1 Audit and docs (`PROJECT_AUDIT.md`, `WEBSITE_TRANSFORMATION_PLAN.md`, `CANVA_INTEGRATION_PLAN.md`, `DATABASE_CHANGE_PLAN.md`, `DEVELOPMENT_PROGRESS.md`, `REMAINING_TASKS.md`) | done |
| 2 Editors removed; nav Home, Services, Our Work, About Us, Pricing, Contact, My Account; "Start Your Design" | done |
| 3 Catalogue: 7 categories, 88 services, Pricing page, Order + Enquiry buttons, home showcases, portfolio chips + preview | done |
| 4 Canva API (server + UI + admin setup page) | coded, unit tested against fake Canva; needs credentials; NOT deployed |
| 5 Customer dashboard: Overview, Profile, Canva, My designs, My enquiries, My orders (+tracking, quotation approval), Uploaded files, Settings | done, mock-tested; needs migrations |
| 6 Admin: Services, Orders (9 statuses), Quotations, Notifications, Canva setup | done; needs migrations |
| 7 Quotations, notifications queue, order history, uploads | migration 004 prepared, 37/37 scratch tests; NOT applied |
| 8 Razorpay preparation (webhook signature + idempotency + amount check) | prepared, 14 tests; NOT deployed, NOT active |
| 9 SEO: sitemap (107 URLs, generator script), robots, service-level titles and structured data | done |
| 10 Release checklist | see `REMAINING_TASKS.md` |

Tests: tsc clean; eslint 0 errors; functions canva 16, submit-enquiry 20, design-preview 14, payments 14, all pass; scratch Postgres 003: 25/25, 004: 37/37; browser (mocked Supabase) site 42, Canva/dashboard 32, auth 35, all pass. Screenshots at 1440/1024/390 px: no horizontal overflow, no console errors.

## CURRENT DIRECTION (2026-12-14): restructure + Canva
Owner decision: discontinue the built-in design/video editors; Shrishti becomes a creative-services and design-ordering site using official Canva REST APIs. See `WEBSITE_RESTRUCTURE_PLAN.md` and `CANVA_INTEGRATION_PLAN.md`. Dev branch only; nothing merged to main, deployed to production, or applied to the live DB under this direction. NOTE: `main` currently still contains the editors (merged earlier at the owner's approval) until the owner approves merging this restructure.

| Stage | State |
|---|---|
| 1 Audit + plan docs | done |
| 2 Remove editors (routes, nav, hub, templates pages, Fabric dependency; old links land on Services) | done, build + tests pass |
| 3 Services (17 categories, built-in list, price = Request a quote), Request a quote form (via live submit-enquiry), new home, portfolio filters | done |
| 4 Canva Edge Function `canva` (PKCE OAuth, encrypted tokens, refresh, designs, export, disconnect, admin status) | code + 16 unit tests against a FAKE Canva; NOT deployed; NOT tested against real Canva |
| 5 Customer dashboard (Canva panel, orders, enquiries, account) | done; 20 UI tests against MOCKED server |
| 6 Admin: Services, Orders, Canva status; Templates removed; Designs kept as read-only records | done, needs migration 003 to be useful |
| 7 Migration 003 + rollback | prepared, 25 checks on scratch Postgres; NOT applied |

Tests now: tsc clean; eslint 0 errors; canva function 16/16; submit-enquiry+design-preview 53/53 (incl. user-link test); scratch Postgres migration 25/25; browser suites: site 41/41, auth 35/35, Canva UI 20/20 (all with mocked Supabase). Not tested: real Canva OAuth/API, real Supabase Auth, deployed functions.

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
| 6 | `submit-enquiry` Edge Function (validation, caps, honeypot, share-token check, per-phone + global throttle; name and phone optional because the live form does not require them) | ✅ 33 handler tests · ✅ **DEPLOYED to live Supabase 2026-12-13 (v1, verify_jwt off) with owner approval** · ⏳ live end-to-end test pending (sandbox cannot reach supabase.co; needs one test enquiry) |
| 7 | Frontend uses `submit-enquiry`, falls back to direct insert only if the function is unreachable; refusals (400/429/403) are shown, never bypassed; hidden honeypot field | ✅ tested with mocked Supabase (25/25) · ⏳ real function not yet exercised against live |
| 8 | Migration 002 (enquiry insert policy becomes studio-only) + rollback | ✅ tested on scratch Postgres · ⏳ **not applied**; apply ONLY after #6 deployed AND #7 live |
| 9 | Catalogue: `?q=` shareable search, multi-word search incl. category name, "Show more" paging (24), visible breadcrumbs + BreadcrumbList JSON-LD | ✅ browser-tested (sample mode, 182 products) |
| 11 | Homepage hero rebuilt to the owner's reference layout (rounded panel, badge, large headline, dividers, rating-style trust row, dark pill + underlined link, tall image card with floating chips, glass stat card, play button, glass product card). Same palette, copy, links and features; only real data shown (no invented stats). | ✅ browser-checked 1440/768/390: no overflow, 0 errors; sample e2e + catalogue tests pass |
| 12 | Licensed photos: 2 CC BY-SA 4.0 Commons photos (offset press by Romain Salomon, screen printing by North Tyneside Art Studio) in a clearly labelled "illustrative, not our studio" band with visible credits (`src/data/imageCredits.ts`, `public/photos/`). 27 more licensed candidates found but Wikimedia rate-limits downloads; none used unseen. | ✅ browser-checked · replace with the studio's own photos when available |
| 13 | Categories page restyled to the owner's reference: search bar + sort menu (default / A to Z / most products), large image tiles (first product's picture, name, "N Products"). Same palette and data; intro no longer says "Twelve" (live has 11). | ✅ browser-tested (search, empty state, sort, tile opens filtered products, no overflow at 1280/390) |
| 14 | **Customer accounts** (dev branch): sign up (name, email, optional phone, password with strength meter, terms), log in, log out, forgot/reset password, account page (edit name/phone, change password), protected `/account`, safe `next=` redirects, 5-failure 30 s lockout, no account enumeration, enquiry form prefilled from the account, header Log in / name link, noindex + robots Disallow. Uses Supabase Auth only: **no database change**; name/phone live in the account's own profile data and never decide access (studio access remains `admin_profiles` only; verified every live write policy requires `is_studio_user()`). Sample mode shows an honest "accounts not available" notice. | ✅ 6 unit tests + 35 browser checks against a MOCKED Supabase Auth API · ⏳ **not yet exercised against the real Supabase Auth** (needs R11 settings + a real test email) · ⏳ not live |
| 10 | Local SEO (**DISABLED again on owner instruction until address + service areas are confirmed separately; `PUBLISH_LOCAL_SEO=false`; draft address kept in `seo.ts` unused**): owner confirmed address (Shri Nagar Colony, Shujalpur Mandi, Madhya Pradesh 465333) → `PUBLISH_LOCAL_SEO=true`; LocalBusiness JSON-LD with that address, local home/about/contact descriptions; PIN added to default settings + migration 001 seed | ✅ browser-verified (10 pages unique; JSON-LD present) · ⏳ not live |

## Verified environments
- Vercel project `shrishti-creation` (prj_CwAg3tNuOGOf5tFwZdMVxXoOflEZ): production = `f21524b`; preview of this branch is READY (deployment protection requires Vercel login to open previews).
- Supabase `qpexxmnkdcfgsfonjilz`: Task 2A + 2B applied and verified; `design-preview` function live; security advisor: only intentional WARNs + leaked-password (R4).
- n8n: connected, **empty** (0 workflows, 0 credentials).

## Next (in order, resume here)
1. (done in code, awaiting approval to deploy) Enquiry hardening — see rows 6–8. Rollout order when approved: deploy function → deploy site → apply migration 002.
1b. Harden `whatsapp-ack` (auth/origin/throttle) so it can be deployed safely once WhatsApp credentials exist.
2. Phase 3 migrations (prepared, unapplied): `categories.parent_id/image/seo_*`, `product_images`, `product_variants`, `reviews`, `portfolio_items` columns, `events`.
3. Catalogue admin UI: subcategories, SEO fields, reorder, safe delete.
4. Homepage dynamic sections from DB (featured/new/trending via events).
5. Phase 4 accounts (needs R3 for production email; can build with Supabase default email in test).
6. Phase 5 design studio upgrades; Phase 6 Business Solutions; Phase 7 admin dashboard; Phase 8 pricing engine (needs R7 numbers), WhatsApp (needs R1), payments (needs R2); Phase 9 SEO/perf; Phase 10 QA.
7. NEW: video-editing studio (see roadmap Phase 5B; decision R8).

## Blocked on owner (does not stop other work)
R1 WhatsApp · R2 payments · R3 SMTP · R4 password protection · R5 domain · R7 prices/GST/location · R8 video approach.

## Studio editor + Video studio (dev branch, not yet live)
- **Design editor** (`src/components/DesignEditor.tsx`): added Canva-style layers panel (select, hide), arrange (front/back), align to page, duplicate, opacity, letter spacing, line height, underline, uppercase, corner radius, shadow, flip, heading/text/body presets, triangle and star shapes, page colour, JPG export, keyboard shortcuts (Delete, Ctrl/Cmd+D, Ctrl/Cmd+Z/Y, arrow nudge). Tested in headless Chromium (add, align, duplicate, undo, delete, layers count); existing e2e suites still pass 27/27 and 35/35.
- **Video studio** (`/video-studio`, `src/pages/VideoStudioPage.tsx`): in-browser, no upload and no cost. Multi-clip timeline, trim, split, reorder, photo duration, fill/fit, looks, text overlays with timing/style, music with volume, 9:16 / 1:1 / 16:9, real-time export to MP4 (H.264 + Opus where the browser supports it) or WebM. Tested: 4 s video + photo + text exported to an 8 s 720x1280 MP4 with audio.
- Not built yet: saving video projects (needs migration 004 approval), transitions, audio waveform, PDF export, stock media library (licensing), mobile touch-optimised timeline.

### Video studio v2 (dev branch)
Redesigned to the owner's reference: dark glass layout, media bin with thumbnails and search, preview with transport bar and full screen, tabbed panel (Video/Text, Animation, Adjust, Templates), multi-track timeline (text, video, music) with lock/mute/hide per track, waveforms, undo/redo (Ctrl+Z), Space/Delete shortcuts. New: colour slides, 5 templates (wedding invitation, save the date, birthday, business promo, festival greeting; placeholder wording only), text animations (fade, slide up, pop, typewriter), clip motion (zoom, fade in), brightness/contrast/saturation/hue/blur and looks. Tested in headless Chromium: add media, template insert, undo/redo, music add, export to 26 s 720x1280 H.264+Opus MP4. NOT built: AI text/image/avatar generation (would need a paid service: needs owner decision), collaboration, tracking, curves/colour wheel, saved projects (migration 004 needs approval).

### Editors polish (dev branch)
- Design studio: removed the "Working area" strip; floating toolbar (undo/redo, zoom, print file); colour swatches and page gradients; heart/arrow/ring/pill shapes; four ready text styles. 
- Video studio: side gallery of 19 built-in templates in 5 categories (Wedding, Birthday, Business, Festival, Social) with animated decorations (frame, circles, confetti, rays, stripes, sparkles); "Start fresh" or "Add to end" when the timeline already has content; 16:9 and 1:1 templates switch the format. Templates are our own originals (placeholder wording): none are copied from Canva or any third party.

### Homepage + editors, round 3 (dev branch)
- Homepage: removed the "How printing works" section (both illustrative photos). The photo files and credits data remain unused in the repo.
- Design studio: Border, Badge, Ribbon, Divider and Speech shapes, rotate slider, keyboard shortcuts panel.
- Video studio: entrance transitions (fade, slide, zoom, wipe), per-clip volume, quick captions (one per line), Instagram 4:5 format.

### Landing page "Create" hub + depth motion (dev branch)
- Landing page now has a Create hub right under the hero: tabs for Design studio (8 blank canvases: invitation, poster A4, flyer A5, visiting card, banner, Instagram post, story, YouTube thumbnail; plus templates) and Video studio (4 formats, 8 template shortcuts, 19 templates in total). Blank canvases are generated in code (`src/data/blankTemplates.ts`); a saved blank design records the blank id as its template. NOT yet tested against the live save function: do that before go-live.
- Depth motion: cards tilt toward the pointer and hero layers drift with it (one delegated listener, off for touch and reduced-motion). Headlines have layered-shadow depth only, with no extra layout cost.
- Hero buttons: Start Designing scrolls to the hub; Make a video opens the video studio.

## Built-in content for both editors (no uploads needed)

- **Graphics library** (`src/data/graphics.ts`): 32 original, code-drawn, recolourable graphics (florals, celebration, decor, icons, shapes). No licence needed.
- **Design studio**: new **Designs** tab with 28 ready-made templates (wedding/birthday/festival/business/social/offer; invitations, posters, flyers, visiting cards, Instagram posts, stories, YouTube thumbnails, banners) in `src/data/designLibrary.ts`; new **Graphics** tab. Same-size templates replace the page in place (Undo works); other sizes open in a new canvas. Graphics recolour from the properties panel.
- **Video studio**: 11 more templates (30 total, new Offer category) and a **Stickers** tab: the same graphics as animated overlays (pop / float) with colour, size, timing and position controls; included in export.
- Verified: typecheck, lint (0 errors), headless render of all 28 designs, sticker overlay renders, regression suites 27/27 and 35/35. Not yet tested: export with a sticker, live save of a library design.
- No stock photo library: licensing/cost needs an owner decision.
- Dev branch only; not merged to main.

## Creative platform programme, phase 1
- Inspected both editors and the environment; wrote EDITOR_ARCHITECTURE.md, EDITOR_FEATURE_STATUS.md, EDITOR_TEST_REPORT.md, EDITOR_COST_REQUIREMENTS.md.
- Design studio: multi-page (add/duplicate/delete/reorder, thumbnails), real multi-page PDF export (RGB), PNG for all pages, IndexedDB autosave with refresh recovery. Verified in headless Chromium.
- Remaining programme (see status file): editing tools (group, lock, crop, filters…), element search, marketplace and media library (needs DB migrations, which need owner approval), video multi-track + save/reopen, AI (needs the owner's GPU machine / approval).

## Video studio restyle (reference screenshot supplied by owner)
Flat dark theme with blue accent, left icon rail (add, templates, elements, media, text, audio, slide), filmstrip thumbnails on clips with a yellow selection outline. Layout and styling only; features unchanged. Verified in headless Chromium with a generated test video; no console errors.

## Template library page (/template-library)
Search, Design/Video filter, 'Explore by type' tiles, category chips, favourites (device-local), sort, masonry grid with live previews (design = rendered miniature, video = first slides). Opens the matching editor. Structure inspired by the owner's screen recording; no third-party templates or photos were copied. 58 templates currently. Verified headless; mobile no overflow. Tiers/prices/popularity not implemented (no real data).

## Pro-style templates with photo slots (round 2)
18 new design templates (3 certificates, birthday/wedding/invitation photo cards, polaroid and moodboard collages, thank-you, recipe, fashion, monogram logo, 2 resumes, presentation title, subscribe banner, menu, portfolio cover) and 9 new video templates (travel, vlog, subscribe, memories, property, product promo, lesson, business intro, congrats). Photo slots are tinted frames; 'Upload your photo' fills the slot with the customer's image (verified, also with a rotated slot). Library page gained Certificate / Photo / Resume tiles. All artwork original; no Canva content copied. Total: 46 design + 39 video templates.

## Demo build
VITE_DEMO=1 keeps the address in memory (src/lib/router.tsx) so the app can run inside an embedded page; used for the Claude artifact demo. Production behaviour unchanged.

## Indian wedding graphics
14 original Indian wedding/festival graphics (kalash, mandap, paisley, toran, rangoli, swastik, peacock, elephant, bangles, mehndi motif, marigold garland, jhumka, jharokha arch, bindi) in a new 'Indian wedding' category. Design studio Graphics tab and Video studio Stickers tab now have category chips; design studio also has search. Two new wedding templates use them (48 designs). Art is simplified/original; elephant and peacock are stylised, not illustrations by a traditional artist.
