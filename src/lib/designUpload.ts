import { supabase } from '@/lib/supabase';

/** Customers can attach a picture of their own design. It is sent to the `upload-design` function, which keeps it private. */
export const ACCEPTED_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp'];
export const MAX_PICK_BYTES = 12 * 1024 * 1024;
const MAX_SIDE = 1600;

/** Checks a chosen file; returns a message for the customer, or '' when it is fine. */
export function checkPickedFile(file: File): string {
  if (!ACCEPTED_IMAGE_TYPES.includes(file.type)) return 'Please choose a PNG, JPG or WebP picture.';
  if (file.size > MAX_PICK_BYTES) return 'That picture is too large. Please choose one under 12 MB.';
  return '';
}

/** Shrinks a big photo (longest side 1600 px) and returns it as base64 JPEG, small enough for the server's 4 MB limit. */
export async function prepareImage(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Your browser could not prepare the picture.');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close?.();
  const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
  return dataUrl.slice(dataUrl.indexOf(',') + 1);
}

/** Same as prepareImage, for a picture that only exists inside the page (a data: address, for example a sample design). */
export async function prepareImageFromSource(src: string): Promise<string> {
  const img = new Image();
  img.decoding = 'async';
  await new Promise<void>((resolve, reject) => { img.onload = () => resolve(); img.onerror = () => reject(new Error('The design picture could not be read.')); img.src = src; });
  const w = img.naturalWidth || 640;
  const h = img.naturalHeight || 880;
  const scale = Math.min(1, MAX_SIDE / Math.max(w, h));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(w * scale));
  canvas.height = Math.max(1, Math.round(h * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Your browser could not prepare the picture.');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
  return dataUrl.slice(dataUrl.indexOf(',') + 1);
}

/** Uploads the picture and returns its private storage path (sent along with the enquiry). */
export async function uploadDesignPicture(file: File, website: string): Promise<string> {
  return sendToServer(await prepareImage(file), website);
}

/** Uploads a picture that lives only in the page (the chosen gallery design), so the studio sees exactly which design was picked. */
export async function uploadDesignFromSource(src: string, website: string): Promise<string> {
  return sendToServer(await prepareImageFromSource(src), website);
}

async function sendToServer(image: string, website: string): Promise<string> {
  if (!supabase) throw new Error('Picture upload needs the live studio connection. Please send a link instead.');
  const { data, error } = await supabase.functions.invoke('upload-design', { body: { image, website } });
  if (!error) {
    const path = (data as { path?: string } | null)?.path;
    if (typeof path === 'string' && path) return path;
    throw new Error('We could not save your picture. Please try again or send a link.');
  }
  const response = (error as { context?: unknown }).context;
  if (response instanceof Response) {
    try {
      const reply = (await response.clone().json()) as { error?: string };
      if (reply?.error && response.status < 500) throw new Error(reply.error);
    } catch (e) {
      if (e instanceof Error && e.message && !/JSON|Unexpected/i.test(e.message)) throw e;
    }
  }
  throw new Error('We could not upload your picture just now. Please try again, or send a link instead.');
}
