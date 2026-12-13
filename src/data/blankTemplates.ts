import type { DesignTemplate } from '@/lib/types';

/**
 * Blank canvases for the "create your own design" hub. They are generated in code, so they are never
 * stored in the catalogue database and cannot affect existing templates. A saved design from one of
 * these simply records the blank id as its template.
 */

export type BlankSpec = {
  id: string;
  label: string;
  hint: string;
  group: 'Social' | 'Print';
  canvasWidth: number;
  canvasHeight: number;
  printWidthMm: number;
  printHeightMm: number;
  bleedMm: number;
  background: string;
};

export const BLANK_SPECS: BlankSpec[] = [
  { id: 'blank-instagram-post', label: 'Instagram post', hint: '1080 × 1080', group: 'Social', canvasWidth: 540, canvasHeight: 540, printWidthMm: 286, printHeightMm: 286, bleedMm: 0, background: '#ffffff' },
  { id: 'blank-story', label: 'Story / Reel cover', hint: '1080 × 1920', group: 'Social', canvasWidth: 360, canvasHeight: 640, printWidthMm: 286, printHeightMm: 508, bleedMm: 0, background: '#ffffff' },
  { id: 'blank-youtube', label: 'YouTube thumbnail', hint: '1280 × 720', group: 'Social', canvasWidth: 640, canvasHeight: 360, printWidthMm: 339, printHeightMm: 191, bleedMm: 0, background: '#ffffff' },
  { id: 'blank-invitation', label: 'Invitation card', hint: '5 × 7 in', group: 'Print', canvasWidth: 500, canvasHeight: 700, printWidthMm: 127, printHeightMm: 178, bleedMm: 3, background: '#fbf4ec' },
  { id: 'blank-poster', label: 'Poster A4', hint: '210 × 297 mm', group: 'Print', canvasWidth: 500, canvasHeight: 707, printWidthMm: 210, printHeightMm: 297, bleedMm: 3, background: '#ffffff' },
  { id: 'blank-flyer', label: 'Flyer A5', hint: '148 × 210 mm', group: 'Print', canvasWidth: 500, canvasHeight: 707, printWidthMm: 148, printHeightMm: 210, bleedMm: 3, background: '#ffffff' },
  { id: 'blank-visiting-card', label: 'Visiting card', hint: '90 × 50 mm', group: 'Print', canvasWidth: 540, canvasHeight: 300, printWidthMm: 90, printHeightMm: 50, bleedMm: 3, background: '#ffffff' },
  { id: 'blank-certificate', label: 'Certificate A4 landscape', hint: '297 × 210 mm', group: 'Print', canvasWidth: 700, canvasHeight: 495, printWidthMm: 297, printHeightMm: 210, bleedMm: 3, background: '#ffffff' },
  { id: 'blank-banner', label: 'Banner 3:1', hint: 'Wide shop banner', group: 'Print', canvasWidth: 900, canvasHeight: 300, printWidthMm: 900, printHeightMm: 300, bleedMm: 5, background: '#ffffff' },
];

export function blankTemplateById(id: string): DesignTemplate | undefined {
  const spec = BLANK_SPECS.find((item) => item.id === id);
  if (!spec) return undefined;
  return {
    id: spec.id,
    name: spec.label,
    productId: '',
    categoryId: '',
    previewImage: '',
    style: 'Blank canvas',
    canvasWidth: spec.canvasWidth,
    canvasHeight: spec.canvasHeight,
    printWidthMm: spec.printWidthMm,
    printHeightMm: spec.printHeightMm,
    bleedMm: spec.bleedMm,
    fonts: ['DM Sans', 'DM Serif Display', 'Georgia', 'Arial', 'Courier New'],
    backgroundColor: spec.background,
    elements: [],
    status: 'active',
  };
}
