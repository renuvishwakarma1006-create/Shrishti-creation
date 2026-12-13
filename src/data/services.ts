/**
 * Built-in service catalogue. This is the FALLBACK shown until the `service_categories` and `services` tables
 * exist in Supabase (prepared migration, not applied). No price is invented: `priceFrom: null` means
 * "Request a quote". No stock or AI imagery is used; the preview tile is drawn from the category colour.
 *
 * `canva` is the Canva design to create through the Connect API: a custom size in pixels, or a Canva preset.
 * (Canva's create-design endpoint accepts a custom width/height; sizes here are a starting suggestion that
 * the studio can edit. VERIFY limits in the Canva developer portal.)
 */
export type CanvaDesignSpec = { kind: 'custom'; width: number; height: number } | { kind: 'preset'; name: 'doc' | 'whiteboard' | 'presentation' };

export type ServiceCategory = {
  id: string;
  name: string;
  description: string;
  accent: string;
  sortOrder: number;
  status: 'active' | 'inactive';
};

export type Service = {
  id: string;
  categoryId: string;
  title: string;
  description: string;
  image: string;
  priceFrom: number | null;
  priceNote: string;
  canva: CanvaDesignSpec | null;
  deliveryNote: string;
  status: 'active' | 'inactive';
  sortOrder: number;
};

const cat = (id: string, name: string, description: string, accent: string): Omit<ServiceCategory, 'sortOrder' | 'status'> => ({ id, name, description, accent });

const CATS = [
  cat('wedding-invitations', 'Wedding & invitations', 'Wedding and function invitations for every community, printed or digital.', '#8a1538'),
  cat('festival-designs', 'Festival designs', 'Greetings, posters and shop offers for Indian festivals.', '#e65100'),
  cat('business-printing', 'Business & printing', 'Cards, stationery, brochures and print-ready business material.', '#37474f'),
  cat('flex-advertising', 'Flex & advertising', 'Banners, hoardings and promotional designs for local businesses.', '#bf360c'),
  cat('social-media', 'Social media', 'Posts, stories, thumbnails and ad creatives sized for each platform.', '#1565c0'),
  cat('branding', 'Branding', 'Logo and brand identity: from colours and type to guideline documents.', '#283593'),
  cat('video-presentation', 'Video & presentation', 'Invitation videos, promotional videos and slide decks.', '#4527a0'),
];

export const SERVICE_CATEGORIES: ServiceCategory[] = CATS.map((c, i) => ({ ...c, sortOrder: i + 1, status: 'active' as const }));

const custom = (width: number, height: number): CanvaDesignSpec => ({ kind: 'custom', width, height });
const slug = (s: string): string => s.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

type Row = [name: string, size: CanvaDesignSpec | null];
const INVITE = custom(1050, 1500), STORY = custom(1080, 1920), POST = custom(1080, 1350), SQUARE = custom(1080, 1080), A4 = custom(2480, 3508), BANNER = custom(3000, 1500);
const names = (list: string[], size: CanvaDesignSpec | null): Row[] => list.map((n) => [n, size]);

const CATALOGUE: Record<string, { blurb: string; delivery: string; rows: Row[] }> = {
  'wedding-invitations': {
    blurb: 'Custom design for', delivery: 'Digital proof first; print-ready file after your approval.',
    rows: [
      ...names(['Hindu wedding invitations', 'Muslim wedding invitations', 'Christian wedding invitations', 'Sikh wedding invitations'], INVITE),
      ...names(['Engagement invitations', 'Haldi invitations', 'Mehndi invitations', 'Reception invitations', 'Save-the-date designs', 'Birthday invitations', 'Anniversary invitations', 'Baby shower invitations', 'Naming ceremony invitations', 'Housewarming invitations', 'Religious event invitations'], POST),
      ['Marriage biodata', A4],
    ],
  },
  'festival-designs': {
    blurb: 'Festival greeting, poster or shop-offer design for', delivery: 'Usually shared as an image for WhatsApp and social media; print file on request.',
    rows: names(['Diwali', 'Holi', 'Navratri', 'Durga Puja', 'Ganesh Chaturthi', 'Eid', 'Christmas', 'Raksha Bandhan', 'Janmashtami', 'Makar Sankranti', 'Pongal', 'Onam', 'Baisakhi', 'Independence Day', 'Republic Day', 'Regional Indian festivals'].map((n) => (n === 'Regional Indian festivals' ? n : `${n} designs`)), SQUARE),
  },
  'business-printing': {
    blurb: 'Print-ready design for', delivery: 'Digital proof first; print-ready PDF after approval. Printing is quoted separately.',
    rows: [
      ['Visiting cards', custom(1050, 600)], ['Business cards', custom(1050, 600)], ['Letterheads', A4], ['Billbooks', A4], ['Envelopes', custom(2550, 1125)], ['ID cards', custom(638, 1011)], ['Certificates', custom(3508, 2480)],
      ['Brochures', A4], ['Pamphlets', A4], ['Flyers', A4], ['Book covers', custom(1600, 2560)], ['Calendars', A4], ['Menu cards', A4], ['Labels', custom(1200, 1200)], ['Packaging designs', custom(1200, 1200)],
      ['Product catalogues', A4], ['Paper stamps and stationery designs', A4],
    ],
  },
  'flex-advertising': {
    blurb: 'Large-format and promotional design for', delivery: 'Print-ready file at the correct proportions; flex printing is quoted separately.',
    rows: [
      ['Shop banners', BANNER], ['Flex banners', BANNER], ['Hoardings', custom(3000, 1000)], ['Event backdrops', custom(3000, 1688)], ['Promotional posters', A4], ['Sale banners', BANNER], ['Grand opening designs', BANNER],
      ['School banners', BANNER], ['Coaching centre ads', POST], ['Hospital ads', POST], ['Restaurant promotions', POST], ['Clothing shop promotions', POST], ['Local business advertising', POST],
    ],
  },
  'social-media': {
    blurb: 'Platform-sized creative for', delivery: 'Delivered as images sized for the platform.',
    rows: [
      ['Instagram posts', POST], ['Instagram stories', STORY], ['Reels covers', STORY], ['YouTube thumbnails', custom(1280, 720)], ['YouTube banners', custom(2560, 1440)], ['WhatsApp status designs', STORY],
      ['Facebook advertisements', custom(1200, 628)], ['Product advertisements', POST], ['Business announcements', SQUARE], ['Promotional creatives', SQUARE],
    ],
  },
  'branding': {
    blurb: 'Brand design service:', delivery: 'Delivered as a set of files and, for guidelines, a PDF document.',
    rows: [['Logo design', custom(1500, 1500)], ['Brand identity', custom(1500, 1500)], ['Business stationery', A4], ['Colour palettes', custom(1500, 1500)], ['Typography selection', custom(1500, 1500)], ['Packaging identity', custom(1200, 1200)], ['Brand guideline documents', { kind: 'preset', name: 'doc' }]],
  },
  'video-presentation': {
    blurb: 'Animated or slide design for', delivery: 'Video files are produced by the studio or in Canva; turnaround depends on length.',
    rows: [
      ['Wedding invitation videos', STORY], ['Haldi and Mehndi invitation videos', STORY], ['Birthday invitation videos', STORY], ['Festival videos', STORY], ['Promotional video designs', STORY], ['Product promotional designs', STORY],
      ['Business presentations', { kind: 'preset', name: 'presentation' }], ['Educational presentations', { kind: 'preset', name: 'presentation' }], ['Social media video designs', STORY],
    ],
  },
};

/** Fallback services, generated from the catalogue above. Descriptions are generic on purpose: no claims, no prices. */
export const SERVICES: Service[] = Object.entries(CATALOGUE).flatMap(([categoryId, group]) =>
  group.rows.map(([name, canva], i): Service => {
    const display = name;
    return {
      id: slug(name), categoryId, title: display,
      description: `${group.blurb} ${display.charAt(0).toLowerCase()}${display.slice(1)}. Tell us your details and preferences and we will send a quotation before any work starts.`,
      image: '', priceFrom: null, priceNote: '', canva, deliveryNote: group.delivery, status: 'active', sortOrder: i + 1,
    };
  }));

export const serviceCategoryName = (id: string): string => SERVICE_CATEGORIES.find((c) => c.id === id)?.name ?? '';
