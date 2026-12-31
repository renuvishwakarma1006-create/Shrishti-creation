import { slotPlaceholder, studioImage } from '@/lib/images';
import type { DesignTemplate, TemplateElement } from '@/lib/types';

/**
 * Master templates. Each one defines its own canvas size, print dimensions and element list.
 * Elements with `editable: false` are locked master artwork; the editor only unlocks the fields
 * marked editable, so a customer can never damage the designer's original composition.
 */

const SANS = 'DM Sans';
const SERIF = 'DM Serif Display';
const INK = '#1e2024';
const CORAL = '#e42b52';
const PEACH = '#ffaf70';
const MUTED = '#686a70';
const CREAM = '#fbf4ec';

const availableFonts = [SANS, SERIF, 'Georgia', 'Arial', 'Courier New'];

function t(id: string, label: string, o: Partial<TemplateElement>): TemplateElement {
  return { id, label, kind: 'text', editable: false, left: 0, top: 0, fontFamily: SANS, fontSize: 16, fill: INK, ...o };
}

function shape(id: string, label: string, o: Partial<TemplateElement>): TemplateElement {
  return { id, label, kind: 'shape', editable: false, left: 0, top: 0, fill: INK, ...o };
}

function img(id: string, label: string, o: Partial<TemplateElement>): TemplateElement {
  return { id, label, kind: 'image', editable: true, left: 0, top: 0, width: 90, height: 90, ...o };
}

export const templates: DesignTemplate[] = [
  {
    id: 'marigold-evening',
    name: 'Marigold Evening',
    productId: 'weddings-wedding-invitation-cards',
    categoryId: 'weddings',
    previewImage: studioImage(
      'elegant wedding invitation card with marigold flowers and coral accents on cream textured paper, portrait flat lay, soft daylight, product photography',
      'portrait_4_3',
    ),
    style: 'Warm editorial invitation',
    canvasWidth: 500,
    canvasHeight: 700,
    printWidthMm: 127,
    printHeightMm: 178,
    bleedMm: 3,
    fonts: availableFonts,
    backgroundColor: CREAM,
    status: 'active',
    elements: [
      shape('bg', 'Master background', { left: 0, top: 0, width: 500, height: 700, fill: CREAM }),
      shape('top-band', 'Master header band', { left: 0, top: 0, width: 500, height: 150, fill: INK }),
      shape('accent-circle', 'Master accent', { left: 380, top: -70, radius: 115, fill: CORAL }),
      t('studio-line', 'Studio line', { left: 48, top: 42, text: 'SHRISHTI CREATION POINT', fontSize: 11, fontWeight: 'bold', charSpacing: 160, fill: PEACH }),
      t('doc-type', 'Document type', { left: 48, top: 74, text: 'WEDDING INVITATION', fontSize: 20, fontFamily: SERIF, fill: '#ffffff' }),
      shape('rule', 'Master rule', { left: 48, top: 178, width: 96, height: 3, fill: CORAL }),
      t('headline', 'Master headline', { left: 48, top: 200, text: 'Your story,\nbeautifully told', fontSize: 42, fontFamily: SERIF, lineHeight: 1.05, fill: INK }),
      t('invite-line', 'Invitation line', { left: 48, top: 344, text: 'Together with our families, we invite you', fontSize: 14, fill: MUTED, editable: true }),
      t('names', 'Names', { left: 48, top: 378, text: 'Your names here', fontSize: 34, fontFamily: SERIF, fontStyle: 'italic', fill: CORAL, editable: true }),
      t('date', 'Date & time', { left: 48, top: 440, text: '12 December 2026 · 7:00 pm', fontSize: 16, fontWeight: '600', fill: INK, editable: true }),
      t('venue', 'Venue', { left: 48, top: 470, text: 'Your venue · Your city', fontSize: 14, fill: MUTED, editable: true }),
      t('footer', 'Master footer', { left: 48, top: 636, text: 'DESIGN + PRINT · SHUJALPUR MANDI', fontSize: 10, fontWeight: 'bold', charSpacing: 120, fill: MUTED }),
      img('logo', 'Logo', { left: 386, top: 600, width: 72, height: 72, role: 'logo', src: slotPlaceholder('minimal monogram logo mark for a design studio, coral and charcoal on white background, simple vector look', 'square') }),
    ],
  },
  {
    id: 'minimal-vows',
    name: 'Minimal Vows',
    productId: 'weddings-wedding-invitation-cards',
    categoryId: 'weddings',
    previewImage: studioImage(
      'minimal white wedding invitation card with thin coral border and modern serif typography, portrait flat lay, soft daylight photograph',
      'portrait_4_3',
    ),
    style: 'Quiet luxury, lots of white space',
    canvasWidth: 500,
    canvasHeight: 700,
    printWidthMm: 127,
    printHeightMm: 178,
    bleedMm: 3,
    fonts: availableFonts,
    backgroundColor: '#ffffff',
    status: 'active',
    elements: [
      shape('bg', 'Master background', { left: 0, top: 0, width: 500, height: 700, fill: '#ffffff' }),
      shape('frame', 'Master frame', { left: 34, top: 34, width: 432, height: 632, fill: '#ffffff', stroke: CORAL, strokeWidth: 1 }),
      t('eyebrow', 'Eyebrow', { left: 60, top: 74, text: 'THE WEDDING OF', fontSize: 11, fontWeight: 'bold', charSpacing: 220, fill: CORAL }),
      t('names', 'Names', { left: 60, top: 122, text: 'Your names here', fontSize: 40, fontFamily: SERIF, width: 380, fill: INK, editable: true }),
      shape('rule', 'Master rule', { left: 60, top: 268, width: 380, height: 1, fill: '#e4ddd4' }),
      t('date', 'Date & time', { left: 60, top: 292, text: 'Saturday, 12 December 2026 · 7:00 pm', fontSize: 15, fill: INK, editable: true }),
      t('venue', 'Venue', { left: 60, top: 322, text: 'Venue name\nCity', fontSize: 14, lineHeight: 1.4, fill: MUTED, editable: true }),
      t('message', 'Message', { left: 60, top: 396, text: 'We would be honoured by your presence as we begin this new chapter together.', fontSize: 14, lineHeight: 1.5, width: 380, fill: MUTED, editable: true }),
      t('rsvp', 'RSVP details', { left: 60, top: 486, text: 'RSVP · Plus one welcome', fontSize: 13, fontWeight: '600', fill: INK, editable: true }),
      t('footer', 'Master footer', { left: 60, top: 604, text: 'SHRISHTI CREATION POINT · WEDDING STATIONERY', fontSize: 9, fontWeight: 'bold', charSpacing: 130, fill: MUTED }),
      img('photo', 'Photo', { left: 300, top: 470, width: 140, height: 110, role: 'photo', src: slotPlaceholder('soft floral illustration in coral and cream, delicate line art, minimal wedding motif, square crop', 'square') }),
    ],
  },
  {
    id: 'studio-mark',
    name: 'Studio Mark',
    productId: 'business-business-cards',
    categoryId: 'business',
    previewImage: studioImage(
      'corporate business card mockup in charcoal and white with a coral accent block, landscape flat lay on a concrete surface, product photograph',
      'landscape_4_3',
    ),
    style: 'Modern classic business card',
    canvasWidth: 700,
    canvasHeight: 400,
    printWidthMm: 89,
    printHeightMm: 51,
    bleedMm: 3,
    fonts: availableFonts,
    backgroundColor: '#ffffff',
    status: 'active',
    elements: [
      shape('bg', 'Master background', { left: 0, top: 0, width: 700, height: 400, fill: '#ffffff' }),
      shape('side-band', 'Master side band', { left: 0, top: 0, width: 250, height: 400, fill: INK }),
      shape('accent-bar', 'Master accent bar', { left: 0, top: 356, width: 250, height: 44, fill: CORAL }),
      t('band-label', 'Band label', { left: 32, top: 40, text: 'DESIGN & PRINT STUDIO', fontSize: 9, fontWeight: 'bold', charSpacing: 150, fill: PEACH }),
      t('name', 'Name', { left: 32, top: 128, text: 'Your name', fontSize: 28, fontFamily: SERIF, fill: '#ffffff', editable: true }),
      t('role', 'Role', { left: 32, top: 168, text: 'Your designation', fontSize: 12, fontWeight: '600', charSpacing: 60, fill: PEACH, editable: true }),
      t('band-footer', 'Band footer', { left: 32, top: 372, text: 'SHRISHTI CREATION POINT', fontSize: 9, fontWeight: 'bold', charSpacing: 90, fill: '#ffffff' }),
      t('contact', 'Contact details', { left: 292, top: 216, text: '8435307499\nhello@shrishticreationpoint.in\nShri Nagar Colony, Shujalpur mandi', fontSize: 13, lineHeight: 1.6, width: 320, fill: MUTED, editable: true }),
      t('tagline', 'Tagline', { left: 292, top: 128, text: 'Creative designs.\nProfessional printing.', fontSize: 20, fontFamily: SERIF, lineHeight: 1.2, fill: INK, editable: true }),
      shape('contact-rule', 'Master rule', { left: 292, top: 196, width: 60, height: 2, fill: CORAL }),
      img('logo', 'Logo', { left: 292, top: 60, width: 120, height: 60, role: 'logo', src: slotPlaceholder('simple geometric logo mark in coral and charcoal for a printing studio, flat vector on white', 'landscape_4_3') }),
    ],
  },
  {
    id: 'shape-your-story',
    name: 'Shape Your Story',
    productId: 'business-visiting-cards',
    categoryId: 'business',
    previewImage: studioImage(
      'visiting card design mockup with a large peach circle shape and bold typography, landscape flat lay on cream paper, product photograph',
      'landscape_4_3',
    ),
    style: 'Editorial grid with bold colour',
    canvasWidth: 700,
    canvasHeight: 400,
    printWidthMm: 89,
    printHeightMm: 51,
    bleedMm: 3,
    fonts: availableFonts,
    backgroundColor: CREAM,
    status: 'active',
    elements: [
      shape('bg', 'Master background', { left: 0, top: 0, width: 700, height: 400, fill: CREAM }),
      shape('big-circle', 'Master accent circle', { left: 540, top: -110, radius: 190, fill: PEACH }),
      shape('bottom-band', 'Master bottom band', { left: 0, top: 340, width: 700, height: 60, fill: INK }),
      t('name', 'Name', { left: 48, top: 62, text: 'Your name', fontSize: 32, fontFamily: SERIF, fill: INK, editable: true }),
      t('role', 'Role', { left: 48, top: 110, text: 'YOUR DESIGNATION', fontSize: 11, fontWeight: 'bold', charSpacing: 180, fill: CORAL, editable: true }),
      shape('rule', 'Master rule', { left: 48, top: 152, width: 70, height: 2, fill: INK }),
      t('contact', 'Contact details', { left: 48, top: 186, text: '8435307499\nhello@shrishticreationpoint.in', fontSize: 13, lineHeight: 1.7, width: 300, fill: MUTED, editable: true }),
      t('footer', 'Master footer', { left: 48, top: 358, text: 'SHRISHTI CREATION POINT · DESIGN + PRINT', fontSize: 9, fontWeight: 'bold', charSpacing: 110, fill: PEACH }),
      img('logo', 'Logo', { left: 600, top: 250, width: 72, height: 72, role: 'logo', src: slotPlaceholder('minimal circular monogram logo in charcoal on a peach background, flat vector mark', 'square') }),
    ],
  },
  {
    id: 'bright-offer',
    name: 'Bright Offer',
    productId: 'marketing-posters',
    categoryId: 'marketing',
    previewImage: studioImage(
      'bold promotional poster design with coral header block and large white typography, portrait mockup on a studio wall, product photograph',
      'portrait_4_3',
    ),
    style: 'Bold campaign poster',
    canvasWidth: 500,
    canvasHeight: 700,
    printWidthMm: 210,
    printHeightMm: 297,
    bleedMm: 3,
    fonts: availableFonts,
    backgroundColor: INK,
    status: 'active',
    elements: [
      shape('bg', 'Master background', { left: 0, top: 0, width: 500, height: 700, fill: INK }),
      shape('header', 'Master header block', { left: 0, top: 0, width: 500, height: 230, fill: CORAL }),
      shape('glow', 'Master accent circle', { left: 330, top: 150, radius: 120, fill: PEACH }),
      t('brand', 'Brand line', { left: 40, top: 40, text: 'SHRISHTI CREATION POINT', fontSize: 10, fontWeight: 'bold', charSpacing: 150, fill: '#ffffff' }),
      t('headline', 'Headline', { left: 40, top: 268, text: 'Your headline goes here', fontSize: 44, fontWeight: 'bold', lineHeight: 1.05, width: 420, fill: '#ffffff', editable: true }),
      t('offer', 'Offer or price', { left: 40, top: 400, text: '50% off this season', fontSize: 26, fontFamily: SERIF, fill: PEACH, editable: true }),
      t('details', 'Details', { left: 40, top: 452, text: 'Add your dates, terms and any small print here.', fontSize: 14, lineHeight: 1.5, width: 380, fill: 'rgba(255,255,255,0.72)', editable: true }),
      t('cta', 'Call to action', { left: 40, top: 540, text: 'Call 8435307499 to book', fontSize: 15, fontWeight: 'bold', fill: '#ffffff', editable: true }),
      t('footer', 'Master footer', { left: 40, top: 640, text: 'DESIGN + PRINT · SHUJALPUR MANDI', fontSize: 9, fontWeight: 'bold', charSpacing: 120, fill: 'rgba(255,255,255,0.45)' }),
      img('photo', 'Product photo', { left: 320, top: 110, width: 140, height: 100, role: 'photo', src: slotPlaceholder('product shot of printed flyers and promotional cards stacked, bright studio lighting, landscape crop', 'landscape_4_3') }),
    ],
  },
  {
    id: 'green-table',
    name: 'Green Table',
    productId: 'digital-instagram-posts',
    categoryId: 'digital',
    previewImage: studioImage(
      'square social media post design with bold coral price typography and a food photo, instagram feed mockup, product photograph',
      'square',
    ),
    style: 'Fresh, tactile social post',
    canvasWidth: 600,
    canvasHeight: 600,
    printWidthMm: 210,
    printHeightMm: 210,
    bleedMm: 0,
    fonts: availableFonts,
    backgroundColor: '#f3f0e6',
    status: 'active',
    elements: [
      shape('bg', 'Master background', { left: 0, top: 0, width: 600, height: 600, fill: '#f3f0e6' }),
      shape('side-panel', 'Master side panel', { left: 0, top: 0, width: 26, height: 600, fill: CORAL }),
      t('headline', 'Headline', { left: 60, top: 70, text: 'Fresh this week', fontSize: 38, fontFamily: SERIF, width: 260, lineHeight: 1.05, fill: INK, editable: true }),
      shape('rule', 'Master rule', { left: 60, top: 210, width: 60, height: 2, fill: CORAL }),
      t('price', 'Price or offer', { left: 60, top: 240, text: '₹199', fontSize: 52, fontWeight: 'bold', fill: CORAL, editable: true }),
      t('caption', 'Caption', { left: 60, top: 330, text: 'Home delivery available in Shujalpur. Order on WhatsApp before 6 pm.', fontSize: 14, lineHeight: 1.5, width: 240, fill: MUTED, editable: true }),
      t('footer', 'Master footer', { left: 60, top: 530, text: 'SHRISHTI CREATION POINT', fontSize: 10, fontWeight: 'bold', charSpacing: 120, fill: INK }),
      img('photo', 'Product photo', { left: 350, top: 120, width: 200, height: 280, role: 'photo', src: slotPlaceholder('appetising indian sweets plated on a dark surface, top down food photography, portrait crop', 'portrait_4_3') }),
      img('logo', 'Logo', { left: 350, top: 440, width: 80, height: 80, role: 'logo', src: slotPlaceholder('minimal round logo mark in coral on cream background, flat vector', 'square') }),
    ],
  },
  {
    id: 'quiet-pages',
    name: 'Quiet Pages',
    productId: 'publishing-book-cover-design',
    categoryId: 'publishing',
    previewImage: studioImage(
      'hardcover book cover mockup with elegant serif title and a muted charcoal band, portrait on a wooden table, publishing product photograph',
      'portrait_4_3',
    ),
    style: 'Editorial book cover',
    canvasWidth: 480,
    canvasHeight: 680,
    printWidthMm: 148,
    printHeightMm: 210,
    bleedMm: 3,
    fonts: availableFonts,
    backgroundColor: '#f7f3ee',
    status: 'active',
    elements: [
      shape('bg', 'Master background', { left: 0, top: 0, width: 480, height: 680, fill: '#f7f3ee' }),
      shape('top-block', 'Master top block', { left: 0, top: 0, width: 480, height: 96, fill: INK }),
      t('imprint', 'Imprint', { left: 40, top: 38, text: 'SHRISHTI CREATION POINT PRESS', fontSize: 9, fontWeight: 'bold', charSpacing: 120, fill: PEACH }),
      shape('rule', 'Master rule', { left: 40, top: 150, width: 56, height: 3, fill: CORAL }),
      t('title', 'Book title', { left: 40, top: 178, text: 'Your book title here', fontSize: 40, fontFamily: SERIF, lineHeight: 1.08, width: 340, fill: INK, editable: true }),
      t('subtitle', 'Subtitle', { left: 40, top: 340, text: 'A short subtitle that explains the book', fontSize: 15, fontStyle: 'italic', width: 340, fill: MUTED, editable: true }),
      t('author', 'Author name', { left: 40, top: 566, text: 'Author name', fontSize: 16, fontWeight: 'bold', fill: INK, editable: true }),
      t('footer', 'Master footer', { left: 40, top: 626, text: 'PRINTED IN INDIA', fontSize: 9, fontWeight: 'bold', charSpacing: 140, fill: MUTED }),
      img('cover-art', 'Cover artwork', { left: 300, top: 120, width: 140, height: 180, role: 'photo', src: slotPlaceholder('abstract editorial cover artwork with coral and charcoal shapes on paper texture, portrait crop', 'portrait_4_3') }),
    ],
  },
  {
    id: 'sunday-menu',
    name: 'Sunday Menu',
    productId: 'custom-menu-card-design',
    categoryId: 'custom',
    previewImage: studioImage(
      'restaurant menu card design mockup in dark charcoal with gold heading typography, portrait on a dark table, product photograph',
      'portrait_4_3',
    ),
    style: 'Dark restaurant menu',
    canvasWidth: 500,
    canvasHeight: 700,
    printWidthMm: 148,
    printHeightMm: 210,
    bleedMm: 3,
    fonts: availableFonts,
    backgroundColor: '#1b1d21',
    status: 'active',
    elements: [
      shape('bg', 'Master background', { left: 0, top: 0, width: 500, height: 700, fill: '#1b1d21' }),
      shape('top-band', 'Master top band', { left: 0, top: 0, width: 500, height: 60, fill: CORAL }),
      t('band-text', 'Band text', { left: 40, top: 22, text: 'SHRISHTI CREATION POINT · MENU DESIGN', fontSize: 9, fontWeight: 'bold', charSpacing: 130, fill: '#ffffff' }),
      t('restaurant', 'Restaurant name', { left: 40, top: 108, text: 'Your restaurant name', fontSize: 34, fontFamily: SERIF, width: 340, fill: PEACH, editable: true }),
      t('tagline', 'Tagline', { left: 40, top: 162, text: 'Seasonal kitchen · Open daily 11 am to 11 pm', fontSize: 12, fill: 'rgba(255,255,255,0.6)', editable: true }),
      shape('rule', 'Master rule', { left: 40, top: 208, width: 420, height: 1, fill: 'rgba(255,255,255,0.18)' }),
      t('items', 'Menu items', { left: 40, top: 240, text: 'Paneer tikka            ₹220\nDal makhani             ₹180\nVeg biryani             ₹210\nTandoori roti           ₹30', fontSize: 16, lineHeight: 2.1, width: 420, fill: '#ffffff', editable: true }),
      shape('rule-2', 'Master rule', { left: 40, top: 500, width: 420, height: 1, fill: 'rgba(255,255,255,0.18)' }),
      t('note', 'Footer note', { left: 40, top: 528, text: 'Prices include taxes. Please inform us about allergies.', fontSize: 12, fill: 'rgba(255,255,255,0.5)', editable: true }),
      t('footer', 'Master footer', { left: 40, top: 632, text: 'PRINTED BY SHRISHTI CREATION POINT', fontSize: 9, fontWeight: 'bold', charSpacing: 120, fill: 'rgba(255,255,255,0.35)' }),
      img('logo', 'Logo', { left: 400, top: 100, width: 60, height: 60, role: 'logo', src: slotPlaceholder('elegant monogram logo in gold on a dark background for a restaurant, flat vector', 'square') }),
    ],
  },
  {
    id: 'festive-glow',
    name: 'Festive Glow',
    productId: 'festivals-diwali-posters',
    categoryId: 'festivals',
    previewImage: studioImage(
      'diwali festival poster design with warm gold typography and glowing diyas on deep red background, square mockup, product photograph',
      'square',
    ),
    style: 'Festive greeting and poster set',
    canvasWidth: 600,
    canvasHeight: 600,
    printWidthMm: 300,
    printHeightMm: 300,
    bleedMm: 0,
    fonts: availableFonts,
    backgroundColor: '#7a1620',
    status: 'active',
    elements: [
      shape('bg', 'Master background', { left: 0, top: 0, width: 600, height: 600, fill: '#7a1620' }),
      shape('glow', 'Master glow', { left: 320, top: 40, radius: 210, fill: '#ff9d4d' }),
      t('greeting', 'Greeting headline', { left: 56, top: 96, text: 'Happy Diwali', fontSize: 46, fontFamily: SERIF, width: 300, fill: '#ffffff', editable: true }),
      t('wish', 'Wish message', { left: 56, top: 240, text: 'Wishing you light, warmth and prosperity this festive season.', fontSize: 15, lineHeight: 1.5, width: 260, fill: 'rgba(255,255,255,0.86)', editable: true }),
      t('from', 'From line', { left: 56, top: 400, text: 'With love, your family name', fontSize: 13, fontWeight: 'bold', fill: PEACH, editable: true }),
      t('footer', 'Master footer', { left: 56, top: 540, text: 'SHRISHTI CREATION POINT · FESTIVE CREATIVE', fontSize: 9, fontWeight: 'bold', charSpacing: 120, fill: 'rgba(255,255,255,0.45)' }),
      img('logo', 'Logo', { left: 430, top: 420, width: 110, height: 110, role: 'logo', src: slotPlaceholder('festive diya lamp illustration in gold line art on a transparent looking background, square crop', 'square') }),
    ],
  },
];

export function templatesForProduct(productId: string): DesignTemplate[] {
  return templates.filter((template) => template.productId === productId && template.status === 'active');
}

export function templatesForCategory(categoryId: string): DesignTemplate[] {
  return templates.filter((template) => template.categoryId === categoryId && template.status === 'active');
}

export function editableFieldsOf(template: DesignTemplate): string[] {
  return template.elements.filter((element) => element.editable).map((element) => element.label);
}
