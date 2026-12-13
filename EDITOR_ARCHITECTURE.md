> HISTORICAL: the built-in design and video editors described here were discontinued on 2026-12-14 (see WEBSITE_RESTRUCTURE_PLAN.md). Kept for reference only.

# Editor architecture

## Inspection findings (this session's container; not the owner's laptop)
- Hardware seen here: 4 CPU cores, 15 GB RAM, **no GPU** (`nvidia-smi` absent). This is a cloud sandbox, not the owner's laptop. **Local AI generation (ComfyUI) cannot be tested or installed from here.** It needs the owner's machine; GPU/VRAM must be inspected there before any model is downloaded.
- Stack: React 18, TypeScript, Vite 7, Tailwind 3, Fabric.js 7 (design canvas), Supabase (Auth, Postgres, Storage, Edge Functions), Vercel.
- Design studio (`src/components/DesignEditor.tsx`): working = select/move/resize/rotate, text editing, shapes, 32 graphics, 28 library designs, layers, align, duplicate, opacity, shadows, gradients, undo/redo, shortcuts, JPG/PNG/print-PNG export, save to Supabase via token-checked function. Now also: multi-page, PDF export, local autosave (see status file).
- Video studio (`src/pages/VideoStudioPage.tsx`): working = clips (trim/split/reorder), text overlays, stickers, captions, music with waveform, transitions, adjustments, 30 templates, real MediaRecorder export (MP4 H.264 when the browser supports it, else WebM). Missing: multiple video tracks, multiple audio tracks, project save/reopen, speed, crop, ffmpeg-based export.
- Live Supabase: `design_projects` (template_id text, product_id text, document stored as JSON), enquiries, Storage bucket holding previews. No tables exist for templates marketplace, media library, favourites, video projects or usage stats.

## Technology choices
| Area | Choice | Why |
|---|---|---|
| Design canvas | **Keep Fabric.js 7** (MIT) | Already integrated with 1,400 lines of working tooling, JSON serialisation, text editing. Konva would mean a rewrite for no gain. |
| PDF | Own dependency-free PDF writer (`src/lib/pdf.ts`), JPEG per page | No licence or bundle cost. RGB only. Vector PDF would need pdf-lib (MIT) later. |
| Autosave | IndexedDB (`src/lib/draftStore.ts`) | Holds large image data URLs that localStorage cannot. Device-local only. |
| Video render | **Keep canvas + MediaRecorder** (real-time) for now | Works today, no download. ffmpeg.wasm (LGPL/GPL build choice, ~30 MB, needs cross-origin isolation headers on Vercel) is a candidate for faster-than-real-time and MP4 guarantees; needs a decision and headers. WebCodecs is a later option (Chromium only). Remotion is server-side React rendering and its licence needs a paid company licence for commercial teams over 3 people: **not adopted**. |
| AI images | ComfyUI on the owner's machine (open source, GPL-3) behind an adapter, **not built yet** | Needs GPU inspection on the owner's laptop. No paid APIs without approval. |
| Stock assets | Pixabay API (free, needs an API key, owner must register; keep key server-side in an Edge Function) | Not built yet. |

## Persistence design
- Pages are kept as an array of Fabric JSON strings. The saved `design_projects.document` carries them additively as `shrishtiPages` / `shrishtiPageIndex` beside the normal Fabric keys, so **no live database change is needed** and older readers still see the current page.
- Planned (needs owner approval to apply live): tables for templates/marketplace, media library (+ Storage policies), video projects, favourites, usage and failures, all with row-level ownership checks. Migrations will be prepared in the repo, tested, and not applied without approval.

## Constraints
- No merge to main, no live migrations, no paid services (see standing rules).
