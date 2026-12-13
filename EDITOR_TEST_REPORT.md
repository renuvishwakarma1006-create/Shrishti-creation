> HISTORICAL: the built-in design and video editors described here were discontinued on 2026-12-14 (see WEBSITE_RESTRUCTURE_PLAN.md). Kept for reference only.

# Editor test report
Environment: headless Chromium (Playwright) against the Vite dev server; Supabase calls mocked or unreachable from the sandbox.

## Design studio, this session
| Test | Result |
|---|---|
| Open blank invitation canvas, apply two library designs, duplicate page, add blank page (3 pages, thumbnails shown) | PASS |
| Switch to page 1 and export PDF | PASS: file produced, 357 KB, `pdfinfo` reports 3 pages, 127 x 178 mm |
| Rendered PDF pages (pdftoppm) match the designs | PASS (page 1 ivory, page 2 blank, page 3 maroon) |
| Reload the page, recovery banner appears, Restore brings back all 3 pages | PASS |
| Console/page errors during the above | none |
| All 28 library designs render without overflow after fixes | PASS (visual check) |
| Regression: mocked-Supabase e2e / auth e2e | 27/27, 35/35 (re-run after pages/PDF/autosave) |

## Not yet tested
Upload image then export; save then reopen multi-page against a real database; video project workflows beyond the earlier export test; permissions and Storage policies (no such features built yet); mobile layouts of the new page strip; performance with large images or long videos.

## Latest round
tsc clean; eslint 0 errors; mocked e2e 27/27 and auth e2e 35/35; headless checks of backdrops, group/ungroup, lock, copy/paste, curved text, crop, photo adjustments, three new video scenes. Not tested: snapping while dragging, distribute, photo filters on large images, video export of new scenes.
