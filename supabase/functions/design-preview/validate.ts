// Pure helpers for the design-preview Edge Function. No Deno or network APIs, so they can be unit
// tested under Node.

export const TOKEN_PATTERN = /^[A-Za-z0-9_-]{6,80}$/;
export const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Largest image accepted after base64 decoding (real previews today: <= ~1.8 MB). */
export const MAX_IMAGE_BYTES = 4 * 1024 * 1024;
/** Largest accepted request body (base64 inflates by 4/3, plus a little JSON). */
export const MAX_BODY_BYTES = Math.ceil((MAX_IMAGE_BYTES * 4) / 3) + 2048;

export type ParsedImage = { mime: 'image/png' | 'image/jpeg' | 'image/webp'; bytes: Uint8Array };
export type ImageError = 'bad-format' | 'too-large' | 'bad-image';

function decodeBase64(b64: string): Uint8Array {
  const binary = atob(b64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) out[i] = binary.charCodeAt(i);
  return out;
}

/** The real type is decided by the file's magic bytes, never by what the caller claims. */
export function sniffImage(bytes: Uint8Array): ParsedImage['mime'] | null {
  if (bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47 && bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a) return 'image/png';
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg';
  if (bytes.length >= 12 && bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 && bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50) return 'image/webp';
  return null;
}

export function parseImageDataUrl(dataUrl: unknown): { ok: true; image: ParsedImage } | { ok: false; error: ImageError } {
  if (typeof dataUrl !== 'string') return { ok: false, error: 'bad-format' };
  const match = /^data:image\/(?:png|jpeg|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(dataUrl);
  if (!match) return { ok: false, error: 'bad-format' };
  const b64 = match[1];
  if (Math.floor((b64.length * 3) / 4) > MAX_IMAGE_BYTES) return { ok: false, error: 'too-large' };
  let bytes: Uint8Array;
  try {
    bytes = decodeBase64(b64);
  } catch {
    return { ok: false, error: 'bad-format' };
  }
  if (bytes.length > MAX_IMAGE_BYTES) return { ok: false, error: 'too-large' };
  const mime = sniffImage(bytes);
  if (!mime) return { ok: false, error: 'bad-image' };
  return { ok: true, image: { mime, bytes } };
}
