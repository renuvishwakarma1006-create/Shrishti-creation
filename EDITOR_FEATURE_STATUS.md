> HISTORICAL: the built-in design and video editors described here were discontinued on 2026-12-14 (see WEBSITE_RESTRUCTURE_PLAN.md). Kept for reference only.

# Editor feature status (honest)
Legend: VERIFIED = exercised in a headless browser this session; BUILT = implemented, not specifically tested; PARTIAL; NOT STARTED.

## Graphic Design Studio
| Feature | Status |
|---|---|
| Workspace (toolbar, left panels, canvas, properties, layers, zoom) | VERIFIED |
| Select/move/resize/rotate, text editing, shapes, shadows, gradients, opacity, align, duplicate, delete, order, undo/redo, shortcuts | VERIFIED (earlier sessions) |
| Fonts | PARTIAL: 5 fonts, weights limited |
| Group/ungroup, lock/unlock, distribute, snap guides, copy/paste | NOT STARTED (Fabric supports them; UI missing) |
| Curved text, text backgrounds, outlines | NOT STARTED |
| Crop, masks/frames, filters (brightness, contrast, saturation, blur), background removal | NOT STARTED |
| Graphics library (32 original, recolourable) | VERIFIED; search/tags NOT STARTED; icons/illustrations/patterns/stickers beyond these NOT STARTED |
| Multi-page: add, duplicate, delete, reorder, thumbnails | VERIFIED |
| PNG export (all pages), JPG, print-ready PNG with bleed | VERIFIED (PNG/JPG); print PNG BUILT |
| Multi-page PDF (RGB, trim size) | VERIFIED: 3-page file opened by poppler |
| Transparent PNG | NOT STARTED (page background is always filled) |
| CMYK / PDF-X | NOT SUPPORTED (exports are RGB; UI says so) |
| Autosave + refresh recovery (device-local) | VERIFIED |
| Server-side save/reopen of multi-page designs | BUILT (pages ride inside document JSON); NOT tested against live DB |
| Rename / duplicate / delete projects, "my projects" list | NOT STARTED |
| Templates: 46 library designs (adds certificates, photo cards, collages, resumes, menu, portfolio, logo, subscribe, presentation title) with photo slots; Upload-your-photo fills the slot (cover fit, rounded/rotated, keeps shape) | VERIFIED; the long list of requested types (certificates, menus, ID cards, calendars, packaging…) and filters (industry, language, tier, popularity) NOT STARTED |
| Page size presets (A4/A3/A5/custom) | PARTIAL: 8 blank sizes only |
| AI assistance | NOT STARTED (no GPU here; see cost file) |

## Video Studio
| Feature | Status |
|---|---|
| Preview, single video track + text track + music, timeline zoom, playback, timecode | VERIFIED (earlier sessions) |
| Trim, split, reorder, delete, volume, transitions, adjustments, captions, stickers, 30 templates | VERIFIED / BUILT |
| MP4 export (real-time MediaRecorder) with progress | VERIFIED earlier (H.264 + Opus, durations matched) |
| Multiple video/audio tracks, clip snapping, clip drag-move, duplicate clip, speed, crop, fade audio, image overlays/watermark | NOT STARTED |
| Save / autosave / reopen / replace media / duplicate project | NOT STARTED (media blobs would go to IndexedDB for autosave and Supabase Storage for saved projects) |
| AI (scripts, captions from speech, clips) | NOT STARTED |

## Platform
| Feature | Status |
|---|---|
| Shared media library, favourites, recents | NOT STARTED |
| Template marketplace (featured/trending, tiers, previews) | NOT STARTED |
| Customer dashboard sections for designs/videos/media | NOT STARTED |
| Admin template/asset/usage management | NOT STARTED |

## Update: Backdrops and pro tools (design studio)
Verified in a headless browser: Backdrops tab (12 original Indian-style backdrops x 6 palettes, applies to the page and removes a covering colour rectangle), multi-select panel, group (Ctrl+G) / ungroup, lock/unlock, copy/paste, snap-to-grid toggle (UI present), photo adjustments (brightness/contrast/saturation/blur), text outline and highlight.
Not verified visually: distribute spacing, filters on a real photo, snap behaviour while dragging.
Still NOT built: curved text, crop/mask UI, background removal, CMYK/PDF-X, multi-track video, ffmpeg export, AI generation, marketplace. Pinterest reference images were not copied; all backdrops are drawn in code.

## Update: Video studio Indian-style scenes
Added animated slide decorations (arch, mandala, paisley) and 3 templates (Mehrab arch invitation, Mandala festival greeting, Paisley save the date). Verified in a headless browser preview (played frame rendered, no console errors). Video export of these scenes not re-tested.

## Update: curved text and photo crop
Curved text (add from Text tab; edit wording, curve -100..100, size, colour) and photo crop (trim left/right/top/bottom) verified in a headless browser with no console errors. Curved text is a group of letters, so double-click typing does not apply; edit it in the panel.
