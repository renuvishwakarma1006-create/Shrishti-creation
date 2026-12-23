/**
 * Pure helpers for the Bulk Product Manager (no browser or Supabase imports, so they are unit-tested in Node).
 * Nothing here decides a price: every new product starts as a Draft with no price ("Contact for price").
 */

export const MAX_IMAGE_BYTES = 25 * 1024 * 1024;
export const UPLOAD_CONCURRENCY = 3;
export type ImageMime = 'image/jpeg' | 'image/png' | 'image/webp';

/** The file's real type from its first bytes; the name or the browser's guess is never trusted. */
export function sniffImage(bytes: Uint8Array): ImageMime | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg';
  if (bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47 && bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a) return 'image/png';
  if (bytes.length >= 12 && bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 && bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50) return 'image/webp';
  return null;
}

export const extensionFor = (mime: ImageMime): string => (mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg');

/** Names worth importing from a ZIP: pictures only, no macOS metadata or hidden files. */
export function isZipImageEntry(name: string): boolean {
  const base = name.split('/').pop() ?? '';
  if (!base || base.startsWith('.') || name.includes('__MACOSX/')) return false;
  return /\.(jpe?g|png|webp)$/i.test(base);
}

export const isZipName = (name: string): boolean => /\.zip$/i.test(name);

/** A readable starting title from a file name: "sankalp coaching1.jpg.jpeg" becomes "Sankalp coaching 1". Always editable. */
export function titleFromFileName(name: string): string {
  let base = (name.split('/').pop() ?? name).replace(/(\.(jpe?g|png|webp))+$/i, '');
  base = base.replace(/[_-]+/g, ' ').replace(/([a-z])(\d)/gi, '$1 $2').replace(/\s+/g, ' ').trim();
  if (!base) return 'Untitled design';
  return (base.charAt(0).toUpperCase() + base.slice(1)).slice(0, 120);
}

/** The draft product's id comes from the picture's fingerprint, so a retry can never create a second product. */
export const productIdFor = (sha256: string): string => `p-${sha256.slice(0, 12)}`;
export const originalPathFor = (sha256: string, mime: ImageMime): string => `originals/${sha256}.${extensionFor(mime)}`;
export const thumbPathFor = (sha256: string): string => `thumbs/${sha256}.webp`;

export function hex(buf: ArrayBuffer): string {
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export type ItemState = 'queued' | 'checking' | 'uploading' | 'saving' | 'done' | 'duplicate' | 'failed' | 'cancelled' | 'invalid';
export const isFinished = (s: ItemState): boolean => s === 'done' || s === 'duplicate' || s === 'invalid';
export const canRetry = (s: ItemState): boolean => s === 'failed' || s === 'cancelled';

/** Runs `work` for every item with at most `limit` running at once; resolves when all are settled. */
export async function runPool<T>(items: T[], limit: number, work: (item: T) => Promise<void>): Promise<void> {
  let next = 0;
  const lanes = Array.from({ length: Math.max(1, Math.min(limit, items.length)) }, async () => {
    while (next < items.length) {
      const item = items[next++];
      try { await work(item); } catch { /* each item reports its own failure */ }
    }
  });
  await Promise.all(lanes);
}

export type UploadSummary = { total: number; done: number; duplicate: number; failed: number; waiting: number };
export function summarize(states: ItemState[]): UploadSummary {
  return {
    total: states.length,
    done: states.filter((s) => s === 'done').length,
    duplicate: states.filter((s) => s === 'duplicate').length,
    failed: states.filter((s) => s === 'failed' || s === 'invalid' || s === 'cancelled').length,
    waiting: states.filter((s) => s === 'queued' || s === 'checking' || s === 'uploading' || s === 'saving').length,
  };
}
