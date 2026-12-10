/**
 * Every image used on the site is generated from a descriptive prompt so no placeholder
 * artwork ships to production. Swap this single helper when the studio supplies real
 * photography (e.g. Supabase Storage public URLs).
 */

export type ImageSize =
  | 'square_hd'
  | 'square'
  | 'portrait_4_3'
  | 'portrait_16_9'
  | 'landscape_4_3'
  | 'landscape_16_9';

const endpoint = 'https://coresg-normal.trae.ai/api/ide/v1/text_to_image';

export function studioImage(prompt: string, size: ImageSize = 'landscape_4_3'): string {
  return `${endpoint}?prompt=${encodeURIComponent(prompt)}&image_size=${size}`;
}
