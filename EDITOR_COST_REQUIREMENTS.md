> HISTORICAL: the built-in design and video editors described here were discontinued on 2026-12-14 (see WEBSITE_RESTRUCTURE_PLAN.md). Kept for reference only.

# Cost and requirements
Nothing here has been purchased or activated.

| Item | Cost | Notes |
|---|---|---|
| Fabric.js, own PDF writer, IndexedDB autosave | Free | Already in use. |
| ffmpeg.wasm (optional) | Free software | ~30 MB download for the customer; needs special headers on Vercel; runs on the customer's device, so slow on weak phones. |
| ComfyUI + open image models | Free software, **needs a GPU machine** | Runs only while the owner's computer is on and reachable. Not suitable as a public service without a server. Hardware must be inspected on the owner's laptop first. Model licences differ (some restrict commercial use): to be checked per model. |
| Public AI generation for customers | **Paid** (cloud GPU or API) | Needs owner approval; cannot be offered as unlimited. |
| Pixabay API | Free, owner must register for a key | Key must be stored as a Supabase secret, never in the browser. Pixabay rules require attribution/hotlink caching limits. |
| Supabase Storage for customer media/exports | Plan quota applies | Video uploads grow quickly; per-user quotas recommended before launch. |
| Video export | Runs on the customer's device | No server cost, but real-time and limited by their device/browser. |
