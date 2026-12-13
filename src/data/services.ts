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
  status: 'active' | 'inactive';
  sortOrder: number;
};

const cat = (id: string, name: string, description: string, accent: string): Omit<ServiceCategory, 'sortOrder' | 'status'> => ({ id, name, description, accent });

const CATS = [
  cat('wedding-invitations', 'Wedding invitation cards', 'Printed and digital wedding cards, from traditional to modern.', '#8a1538'),
  cat('engagement-events', 'Engagement and event invitations', 'Roka, engagement, baby shower, housewarming and other function invites.', '#b4531f'),
  cat('birthday-anniversary', 'Birthday and anniversary designs', 'Cards, posters and banners for birthdays and anniversaries.', '#c2185b'),
  cat('festival-designs', 'Festival designs', 'Greetings and posters for Diwali, Holi, Eid, Navratri and more.', '#e65100'),
  cat('social-media', 'Social media posts and advertisements', 'Posts, stories and ad creatives sized for each platform.', '#1565c0'),
  cat('business-cards', 'Business and visiting cards', 'Visiting cards and business stationery.', '#37474f'),
  cat('letterheads-billbooks', 'Letterheads and billbooks', 'Letterheads, bill books and receipt books ready for print.', '#455a64'),
  cat('brochures-pamphlets', 'Brochures and pamphlets', 'Folded brochures, flyers and pamphlets.', '#00695c'),
  cat('posters-promotions', 'Posters and promotional designs', 'Posters and promotional material for shops and events.', '#6a1b9a'),
  cat('flex-hoardings', 'Flex and hoardings', 'Large-format flex banners and hoarding designs.', '#bf360c'),
  cat('packaging-labels', 'Packaging and labels', 'Product labels, boxes and packaging artwork.', '#2e7d32'),
  cat('logo-branding', 'Logo and branding', 'Logo design and a simple brand identity.', '#283593'),
  cat('product-ads', 'Product advertisements', 'Advertisement designs for products and offers.', '#ad1457'),
  cat('video-invitations', 'Video invitations', 'Animated invitation videos for weddings and functions.', '#4527a0'),
  cat('promo-videos', 'Promotional video designs', 'Short promotional videos and reels for businesses.', '#0277bd'),
  cat('presentations', 'Presentation designs', 'Slide decks for business, school and events.', '#00838f'),
  cat('custom-design', 'Custom graphic design services', 'Anything else: tell us the brief and we will design it.', '#1e2024'),
];

export const SERVICE_CATEGORIES: ServiceCategory[] = CATS.map((c, i) => ({ ...c, sortOrder: i + 1, status: 'active' as const }));

const custom = (width: number, height: number): CanvaDesignSpec => ({ kind: 'custom', width, height });

const svc = (categoryId: string, title: string, description: string, canva: CanvaDesignSpec | null): Omit<Service, 'id' | 'sortOrder' | 'status' | 'image' | 'priceFrom' | 'priceNote'> => ({ categoryId, title, description, canva });

const RAW = [
  svc('wedding-invitations', 'Printed wedding card', 'Custom-designed wedding card with your family details, ready for printing in your chosen paper and finish.', custom(1050, 1500)),
  svc('wedding-invitations', 'Digital wedding invitation (image)', 'A shareable invitation image for WhatsApp and social media.', custom(1080, 1920)),
  svc('engagement-events', 'Engagement or roka invitation', 'Invitation design for engagement, roka, ring ceremony and similar functions.', custom(1080, 1350)),
  svc('engagement-events', 'Baby shower or housewarming invite', 'Invitation for family functions and celebrations.', custom(1080, 1350)),
  svc('birthday-anniversary', 'Birthday invitation or poster', 'Birthday invitation card, poster or banner design.', custom(1080, 1350)),
  svc('birthday-anniversary', 'Anniversary design', 'Anniversary card, photo poster or social post.', custom(1080, 1080)),
  svc('festival-designs', 'Festival greeting post', 'Greeting design for a festival, for sharing or for shop display.', custom(1080, 1080)),
  svc('festival-designs', 'Festival offer poster', 'Festive sale or offer poster for your shop.', custom(1080, 1350)),
  svc('social-media', 'Social media post', 'Post design for Instagram, Facebook or WhatsApp status.', custom(1080, 1080)),
  svc('social-media', 'Story or reel cover', 'Vertical story and reel cover designs.', custom(1080, 1920)),
  svc('business-cards', 'Visiting card', 'Visiting card design in standard size, front and back.', custom(1050, 600)),
  svc('letterheads-billbooks', 'Letterhead', 'Letterhead designed for your business and ready to print on A4.', custom(2480, 3508)),
  svc('letterheads-billbooks', 'Bill book or receipt book', 'Bill and receipt book layout with your business details.', custom(2480, 3508)),
  svc('brochures-pamphlets', 'Brochure or pamphlet', 'Single or folded brochure, flyer or pamphlet.', custom(2480, 3508)),
  svc('posters-promotions', 'Promotional poster', 'Poster for a sale, event or announcement.', custom(2480, 3508)),
  svc('flex-hoardings', 'Flex banner design', 'Large-format banner design with correct proportions for printing.', custom(3000, 1500)),
  svc('packaging-labels', 'Product label', 'Label design for bottles, jars, boxes and packets.', custom(1200, 1200)),
  svc('logo-branding', 'Logo design', 'A logo for your business with simple usage files.', custom(1500, 1500)),
  svc('product-ads', 'Product advertisement', 'Advertisement design featuring your product and offer.', custom(1080, 1350)),
  svc('video-invitations', 'Video invitation', 'Animated invitation video. Video editing is done by the studio or in Canva.', custom(1080, 1920)),
  svc('promo-videos', 'Promotional video or reel', 'Short promotional video for your business.', custom(1080, 1920)),
  svc('presentations', 'Presentation deck', 'Slide deck for business, school or events.', { kind: 'preset', name: 'presentation' }),
  svc('custom-design', 'Custom design brief', 'Tell us what you need and we will quote for it.', null),
];

export const SERVICES: Service[] = RAW.map((s, i) => ({ ...s, id: `${s.categoryId}-${i + 1}`, image: '', priceFrom: null, priceNote: '', status: 'active' as const, sortOrder: i + 1 }));

export const serviceCategoryName = (id: string): string => SERVICE_CATEGORIES.find((c) => c.id === id)?.name ?? '';
