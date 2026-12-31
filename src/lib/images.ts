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

import { drawnMockupDataUri, mockupDataUri } from '@/lib/mockups';

/**
 * Self-hosted artwork: every image is a generated SVG mockup chosen from the description,
 * so the site never depends on a third-party image host. Swap this helper when the studio
 * supplies real photography (e.g. Supabase Storage public URLs).
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function studioImage(prompt: string, _size: ImageSize = 'landscape_4_3'): string {
  return mockupDataUri(prompt);
}

/** A drawn placeholder for an editable slot inside a template (logo or photo the customer replaces). */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function slotPlaceholder(prompt: string, _size: ImageSize = 'square'): string {
  return drawnMockupDataUri(prompt);
}
