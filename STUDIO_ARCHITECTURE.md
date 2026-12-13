> HISTORICAL: the built-in design and video editors described here were discontinued on 2026-12-14 (see WEBSITE_RESTRUCTURE_PLAN.md). Kept for reference only.

# Graphic Design + Video Studio: architecture (DRAFT, nothing here is built yet)

Status: design only. No paid service or new dependency is required by this plan; anything that would cost money is marked 💲 and needs the owner's approval first.

## 1. Graphic design studio (exists today, to be extended)
- Engine: Fabric.js 7 canvas editor (`/editor/:templateId`), templates in `src/data/templates.ts`, saved designs in `design_projects` (token-gated RPCs), previews via `design-preview` Edge Function. **All of this keeps working unchanged.**
- Planned additions (each additive, behind the existing save path):
  1. Centre the canvas and fix title truncation on mobile (known issue).
  2. Asset library: owner-uploaded logos/photos in a new Storage bucket (needs approval for any Storage change).
  3. Export: PNG at 2x/4x (browser), print PDF with bleed marks (pdf-lib, MIT) 🆓.
  4. Undo/redo history cap, snap guides, alignment tools (Fabric built-ins).

## 2. Video studio (new)
**Principle: everything runs in the customer's browser. No server rendering, no per-minute cost.**

| Concern | Choice | Licence / cost |
|---|---|---|
| Decode/encode | WebCodecs (built into Chrome, Edge, Safari 16.4+, Firefox recent) + `mediabunny` or `mp4-muxer` for MP4 packaging | MIT, free |
| Fallback for old browsers | `@ffmpeg/ffmpeg` (wasm). Heavier (~30 MB) and needs cross-origin isolation for multi-thread; load on demand only | MIT wrapper, LGPL core, free |
| Timeline UI | Own React component: tracks (video, image, text, audio), trim/split, drag to reorder | none |
| Compositing | Canvas 2D per frame (reuse Fabric objects for text/stickers so graphic and video studios share one overlay engine) | none |
| Audio | Web Audio API for mixing; music only from licensed/owner-supplied files | none |
| Presets | 9:16 reels/status, 1:1 post, 16:9 YouTube, A-ratio banners | none |
| Storage | project JSON in Postgres; media in a private bucket scoped per project token (same token pattern as `design_projects`) | Supabase plan limits apply ⚠️ |

Limits to be honest about: in-browser export of long/4K video is slow on cheap phones; a 60-second 1080p clip is the practical target. If the owner later wants heavy rendering, a server option exists (e.g. Shotstack or Creatomate 💲 per rendered minute), but it is NOT part of this plan unless approved.

### Data model (migration 004, to be prepared and tested locally, NOT applied)
- `video_projects(id uuid pk, share_token text unique, title, aspect text, duration_ms int, timeline jsonb, status, created_at, updated_at)`
- `video_assets(id uuid pk, project_id fk, kind text check in ('video','image','audio'), storage_path, bytes bigint, duration_ms, created_at)`
- RLS: studio-only direct access; customers use token-gated SECURITY DEFINER RPCs exactly like `get_design_project_by_token` / `save_design_project`; Storage via an Edge Function that checks the token (same as `design-preview`). Size caps: 25 MB per file, 10 files per project (adjustable).

### Delivery order
1. Shared overlay engine + timeline JSON schema (pure TypeScript, unit-testable, no DB).
2. Browser prototype: trim + text overlay + MP4 export of one clip (feasibility test in headless Chromium).
3. Project save/load (needs migration 004 approval).
4. Templates for reels/ads; admin management.

### Decisions needed from the owner
- Confirm "in-browser only" (free) vs. adding paid server rendering later.
- Music policy: customers upload their own, or the studio supplies licensed tracks.
- Supabase plan: current file-size/storage limits (Project Settings → Billing) decide how long videos can be saved.
