import { unzip } from 'fflate';
import { supabase } from '@/lib/supabase';
import {
  MAX_IMAGE_BYTES, UPLOAD_CONCURRENCY, canRetry, hex, isFinished, isZipImageEntry, isZipName, originalPathFor, productIdFor, runPool, sniffImage,
  thumbPathFor, titleFromFileName, type ItemState,
} from '@/lib/productUploadCore';

/**
 * Bulk Product Manager — upload engine. Lives outside React so uploads keep running while the owner moves around Admin.
 * Each picture: real type checked from its bytes → fingerprint (SHA-256) → skipped if already uploaded → original stored in the
 * private product-originals bucket (with upload progress, cancellable) → a small WebP thumbnail → a Draft product with NO price
 * (its id comes from the fingerprint, so retries never duplicate) → a product_images row → a line in product_uploads.
 * Row level security and the services_guard trigger decide what the signed-in studio user may do; nothing here can set a price.
 */
export type UploadItem = {
  key: string; name: string; size: number; file: Blob; previewUrl: string; categoryId: string; selected: boolean;
  state: ItemState; progress: number; error: string; sha?: string; productId?: string;
};

type Listener = () => void;
let items: UploadItem[] = [];
let running = false;
const listeners = new Set<Listener>();
const xhrs = new Map<string, XMLHttpRequest>();
let batchId = crypto.randomUUID();
let counter = 0;

const emit = () => { items = [...items]; listeners.forEach((l) => l()); };
const patch = (key: string, p: Partial<UploadItem>) => { items = items.map((i) => (i.key === key ? { ...i, ...p } : i)); listeners.forEach((l) => l()); };
export const uploadStore = {
  subscribe(l: Listener) { listeners.add(l); return () => { listeners.delete(l); }; },
  get: () => items,
  isRunning: () => running,
};

/** Adds picked or dropped files; ZIPs are opened in the browser and only their pictures are added. */
export async function addFiles(files: File[], categoryId: string): Promise<{ added: number; skipped: number }> {
  let added = 0; let skipped = 0;
  for (const f of files) {
    if (isZipName(f.name)) {
      const entries = await unzipPictures(f);
      for (const [name, blob] of entries) { push(name, blob, categoryId); added++; }
      continue;
    }
    if (/\.(jpe?g|png|webp)$/i.test(f.name) || /^image\/(jpeg|png|webp)$/.test(f.type)) { push(f.name, f, categoryId); added++; } else skipped++;
  }
  emit();
  return { added, skipped };
}

function push(name: string, blob: Blob, categoryId: string) {
  const big = blob.size > MAX_IMAGE_BYTES;
  items.push({ key: `u${++counter}`, name: name.split('/').pop() ?? name, size: blob.size, file: blob, previewUrl: URL.createObjectURL(blob), categoryId, selected: false,
    state: big ? 'invalid' : 'queued', progress: 0, error: big ? 'Larger than 25 MB.' : '' });
}

function unzipPictures(file: File): Promise<[string, Blob][]> {
  return file.arrayBuffer().then((buf) => new Promise((resolve, reject) => {
    unzip(new Uint8Array(buf), { filter: (f) => isZipImageEntry(f.name) && f.originalSize <= MAX_IMAGE_BYTES * 2 }, (err, out) => {
      if (err) { reject(new Error('This ZIP file could not be opened.')); return; }
      resolve(Object.entries(out).sort(([a], [b]) => a.localeCompare(b)).map(([name, data]) => [name, new Blob([data])]));
    });
  }));
}

export function setCategory(keys: string[], categoryId: string) { const set = new Set(keys); items = items.map((i) => (set.has(i.key) && !isFinished(i.state) ? { ...i, categoryId } : i)); emit(); }
export function toggleSelect(key: string, value?: boolean) { items = items.map((i) => (i.key === key ? { ...i, selected: value ?? !i.selected } : i)); emit(); }
export function selectAll(value: boolean) { items = items.map((i) => ({ ...i, selected: value })); emit(); }
export function remove(key: string) { const it = items.find((i) => i.key === key); if (!it || it.state === 'uploading' || it.state === 'saving' || it.state === 'checking') return; URL.revokeObjectURL(it.previewUrl); items = items.filter((i) => i.key !== key); emit(); }
export function clearFinished() { items.filter((i) => isFinished(i.state)).forEach((i) => URL.revokeObjectURL(i.previewUrl)); items = items.filter((i) => !isFinished(i.state)); emit(); }
export function cancel(key: string) {
  const it = items.find((i) => i.key === key); if (!it) return;
  if (it.state === 'queued') { patch(key, { state: 'cancelled', error: 'Cancelled.' }); return; }
  xhrs.get(key)?.abort();
}
export function retry(keys?: string[]) { const set = keys ? new Set(keys) : null; items = items.map((i) => (canRetry(i.state) && (!set || set.has(i.key)) ? { ...i, state: 'queued', progress: 0, error: '' } : i)); emit(); }

/** Uploads everything queued, three at a time. Safe to call again; already-running work is not repeated. */
export async function startUploads(): Promise<void> {
  if (running || !supabase) return;
  running = true; emit();
  try {
    while (items.some((i) => i.state === 'queued')) {
      const queue = items.filter((i) => i.state === 'queued').map((i) => i.key);
      await runPool(queue, UPLOAD_CONCURRENCY, (key) => processOne(key));
    }
  } finally { running = false; batchId = crypto.randomUUID(); emit(); }
}

async function log(status: 'uploaded' | 'duplicate' | 'failed', it: UploadItem, extra: { sha?: string; error?: string; imageId?: string; serviceId?: string }) {
  if (!supabase) return;
  await supabase.from('product_uploads').insert({ batch_id: batchId, file_name: it.name.slice(0, 200), sha256: extra.sha ?? null, status, error: (extra.error ?? '').slice(0, 500), image_id: extra.imageId ?? null, service_id: extra.serviceId ?? null });
}

async function processOne(key: string): Promise<void> {
  const db = supabase; const it0 = items.find((i) => i.key === key);
  if (!db || !it0 || it0.state !== 'queued') return;
  const it = it0;
  patch(key, { state: 'checking', progress: 0, error: '' });
  try {
    const bytes = new Uint8Array(await it.file.arrayBuffer());
    const mime = sniffImage(bytes.subarray(0, 16));
    if (!mime) { patch(key, { state: 'invalid', error: 'Not a JPG, PNG or WebP picture.' }); await log('failed', it, { error: 'not an image' }); return; }
    const sha = hex(await crypto.subtle.digest('SHA-256', bytes));
    const productId = productIdFor(sha);
    patch(key, { sha, productId });
    // Duplicate: the same picture is already in this list (done) or already saved earlier.
    if (items.some((o) => o.key !== key && o.sha === sha && (o.state === 'done' || o.state === 'saving' || o.state === 'uploading'))) {
      patch(key, { state: 'duplicate', error: 'Same picture as another one in this list.' }); await log('duplicate', it, { sha }); return;
    }
    const existing = await db.from('product_images').select('id, service_id').eq('sha256', sha).eq('kind', 'original').maybeSingle();
    if (existing.error) throw new Error(existing.error.message);
    if (existing.data) { patch(key, { state: 'duplicate', productId: existing.data.service_id ?? productId, error: 'Already uploaded earlier.' }); await log('duplicate', it, { sha, imageId: existing.data.id, serviceId: existing.data.service_id ?? undefined }); return; }

    patch(key, { state: 'uploading' });
    const path = originalPathFor(sha, mime);
    await putObject(key, path, new Blob([bytes], { type: mime }), mime, (p) => patch(key, { progress: Math.round(p * 90) }));
    const { width, height, thumb } = await makeThumb(it.file);
    if (thumb) await putObject(key, thumbPathFor(sha), thumb, 'image/webp', () => undefined).catch(() => undefined);

    patch(key, { state: 'saving', progress: 95 });
    const svc = await db.from('services').upsert({ id: productId, category_id: it.categoryId, title: titleFromFileName(it.name), description: '', image: '', workflow_status: 'draft' }, { onConflict: 'id', ignoreDuplicates: true });
    if (svc.error) throw new Error(svc.error.message);
    const img = await db.from('product_images').insert({ service_id: productId, kind: 'original', version: 1, storage_bucket: 'product-originals', storage_path: path, file_name: it.name.slice(0, 200), sha256: sha, mime_type: mime, size_bytes: bytes.length, width, height, is_primary: true }).select('id').single();
    if (img.error) {
      if (img.error.code === '23505') { patch(key, { state: 'duplicate', error: 'Already uploaded earlier.' }); await log('duplicate', it, { sha, serviceId: productId }); return; }
      throw new Error(img.error.message);
    }
    patch(key, { state: 'done', progress: 100 });
    await log('uploaded', it, { sha, imageId: img.data.id, serviceId: productId });
  } catch (e) {
    const cancelled = e instanceof Error && e.message === 'cancelled';
    patch(key, { state: cancelled ? 'cancelled' : 'failed', error: cancelled ? 'Cancelled.' : e instanceof Error ? e.message : 'Upload failed.' });
    if (!cancelled) await log('failed', it, { sha: items.find((i) => i.key === key)?.sha, error: e instanceof Error ? e.message : 'failed' }).catch(() => undefined);
  } finally { xhrs.delete(key); }
}

/** Storage upload with progress and cancel (supabase-js has no progress callback). An object that already exists counts as stored. */
async function putObject(key: string, path: string, body: Blob, mime: string, onProgress: (p: number) => void): Promise<void> {
  const url = import.meta.env.VITE_SUPABASE_URL as string;
  const apikey = (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? import.meta.env.VITE_SUPABASE_ANON_KEY) as string;
  const token = (await supabase!.auth.getSession()).data.session?.access_token;
  if (!token) throw new Error('Please sign in again.');
  await new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest(); xhrs.set(key, xhr);
    xhr.open('POST', `${url}/storage/v1/object/product-originals/${path}`);
    xhr.setRequestHeader('authorization', `Bearer ${token}`); xhr.setRequestHeader('apikey', apikey);
    xhr.setRequestHeader('content-type', mime); xhr.setRequestHeader('x-upsert', 'false'); xhr.setRequestHeader('cache-control', '31536000');
    xhr.upload.onprogress = (e) => { if (e.lengthComputable) onProgress(e.loaded / e.total); };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) { resolve(); return; }
      if (xhr.status === 409 || /already exists|Duplicate/i.test(xhr.responseText)) { resolve(); return; }
      let msg = `Storage error ${xhr.status}`; try { msg = (JSON.parse(xhr.responseText) as { message?: string }).message ?? msg; } catch { /* plain text */ }
      reject(new Error(msg));
    };
    xhr.onerror = () => reject(new Error('Network error while uploading.'));
    xhr.onabort = () => reject(new Error('cancelled'));
    xhr.send(body);
  });
}

async function makeThumb(file: Blob): Promise<{ width: number | null; height: number | null; thumb: Blob | null }> {
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, 640 / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(bmp.width * scale)); c.height = Math.max(1, Math.round(bmp.height * scale));
    c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
    const thumb = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/webp', 0.82));
    const out = { width: bmp.width, height: bmp.height, thumb };
    bmp.close();
    return out;
  } catch { return { width: null, height: null, thumb: null }; }
}
