import { studioImage } from '@/lib/images';
import type { Category, PrintOptionGroup, Product } from '@/lib/types';

/**
 * The complete sample catalogue. Every category and product listed in the studio's brief is
 * generated from the seed below so the catalogue is data-driven rather than hardcoded into
 * pages. The studio can activate/deactivate and edit any of it from the admin dashboard.
 */

type ProductOverride = Partial<
  Pick<Product, 'sizes' | 'paperTypes' | 'finishes' | 'minQuantity' | 'tags' | 'description'>
> & { featured?: boolean };

type CategorySeed = {
  id: string;
  name: string;
  shortName: string;
  description: string;
  accent: string;
  sortOrder: number;
  /** Digital-only categories skip print-specific questions. */
  profile: 'print' | 'digital';
  prompts: [string, string, string];
  describe: (name: string) => string;
  sizes: string[];
  paperTypes: string[];
  finishes: string[];
  minQuantity?: number;
  tags: string[];
  items: string[];
  overrides?: Record<string, ProductOverride>;
};

export function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

const categorySeeds: CategorySeed[] = [
  {
    id: 'weddings',
    name: 'Wedding & Invitation Design',
    shortName: 'Invitations',
    description: 'Thoughtful stationery for the moments a family remembers for a lifetime.',
    accent: 'coral',
    sortOrder: 1,
    profile: 'print',
    prompts: [
      'elegant Indian wedding invitation card suite with marigold and coral accents on textured cream paper, flat lay, soft daylight, professional product photography',
      'digital wedding invitation design displayed on a smartphone screen beside printed cards, warm minimal styling, professional photo',
      'engagement and reception invitation cards with gold foil detailing arranged on a linen cloth, soft studio light, print photography',
    ],
    describe: (name) =>
      `${name} shaped around your names, dates and venue — with a print or digital format that suits the way you are celebrating.`,
    sizes: ['5 × 7 in', 'A5', 'DL', 'Custom size'],
    paperTypes: ['Textured art card', 'Metallic pearl', 'Handmade cotton', 'Recycled matte'],
    finishes: ['Matte', 'Gloss', 'Gold foil', 'Spot UV', 'Emboss'],
    minQuantity: 50,
    tags: ['Wedding', 'Customisable'],
    items: [
      'Wedding Invitation Cards',
      'Digital Wedding Invitations',
      'Engagement Invitations',
      'Reception Invitations',
      'Save the Date Cards',
      'Birthday Invitations',
      'Anniversary Invitations',
      'Baby Shower Invitations',
      'Naming Ceremony Invitations',
      'Housewarming Invitations',
      'Religious Ceremony Invitations',
      'Festival Invitations',
      'Event Invitations',
      'Invitation Envelopes',
      'Wedding Welcome Boards',
      'Wedding Itinerary Cards',
      'Thank You Cards',
    ],
    overrides: {
      'Digital Wedding Invitations': {
        sizes: ['1080 × 1920 px', '1080 × 1080 px'],
        paperTypes: ['Not applicable — digital delivery'],
        finishes: ['Static image set', 'Animated video', 'WhatsApp ready'],
        minQuantity: undefined,
        tags: ['Wedding', 'Digital'],
        featured: true,
      },
      'Wedding Invitation Cards': { featured: true },
    },
  },
  {
    id: 'business',
    name: 'Business & Corporate Stationery',
    shortName: 'Business',
    description: 'Sharp, consistent essentials that make a business look established.',
    accent: 'ink',
    sortOrder: 2,
    profile: 'print',
    prompts: [
      'corporate business card and letterhead stationery set in charcoal and white on a desk, top down view, soft studio light, professional print photography',
      'invoice book, bill book and receipt book stacked with clean typography on a wooden desk, daylight product photo',
      'company identity card and rubber stamp design on a neutral background, minimal corporate styling',
    ],
    describe: (name) =>
      `${name} designed to stay consistent across every piece of your paperwork, so customers recognise your business instantly.`,
    sizes: ['3.5 × 2 in', 'A4', 'A5', 'Custom size'],
    paperTypes: ['300 GSM art card', '350 GSM matt card', 'Maplitho 90 GSM', 'Bond paper'],
    finishes: ['Matte', 'Gloss', 'Soft touch lamination', 'Spot UV'],
    minQuantity: 100,
    tags: ['Business', 'Print ready'],
    items: [
      'Business Cards',
      'Visiting Cards',
      'Letterheads',
      'Bill Books',
      'Invoice Books',
      'Receipt Books',
      'Quotation Books',
      'Cash Memo Books',
      'Envelopes',
      'Company ID Cards',
      'Employee ID Cards',
      'Office Stationery Sets',
      'Paper Stamps',
      'Rubber Stamp Design',
      'Company Profile Design',
      'Presentation Folders',
      'Notepads',
      'Office Forms',
    ],
    overrides: {
      'Business Cards': { featured: true },
      Letterheads: { featured: true },
    },
  },
  {
    id: 'marketing',
    name: 'Marketing & Advertising Materials',
    shortName: 'Marketing',
    description: 'Creative collateral built to be noticed, read and remembered.',
    accent: 'apricot',
    sortOrder: 3,
    profile: 'print',
    prompts: [
      'colourful promotional poster and flyer mockup on a designer desk, bold typography, coral accents, bright studio lighting',
      'tri-fold brochure spread open on a light table with clean layout, high end print photography',
      'loyalty card, discount coupon and promotional card set on a neutral surface, professional product photo',
    ],
    describe: (name) =>
      `${name} built around one clear message, so your offer is understood at a glance and easy to act on.`,
    sizes: ['A4', 'A3', 'A5', '12 × 18 in', 'Custom size'],
    paperTypes: ['130 GSM art paper', '170 GSM art paper', '300 GSM art card', 'Maplitho'],
    finishes: ['Matte', 'Gloss', 'Lamination', 'Crease and fold'],
    minQuantity: 100,
    tags: ['Marketing', 'Quick proof'],
    items: [
      'Posters',
      'Flyers',
      'Pamphlets',
      'Brochures',
      'Leaflets',
      'Product Catalogues',
      'Promotional Cards',
      'Discount Coupons',
      'Loyalty Cards',
      'Marketing Banners',
      'Advertisement Designs',
      'Social Media Advertisements',
      'Newspaper Advertisements',
      'Event Promotion Designs',
      'Campaign Creatives',
      'Promotional Standee Designs',
    ],
    overrides: {
      Brochures: { featured: true },
      Posters: { featured: true },
    },
  },
  {
    id: 'outdoor',
    name: 'Flex, Banner & Outdoor Printing',
    shortName: 'Outdoor',
    description: 'High-impact formats for shop fronts, events and campaigns.',
    accent: 'blue',
    sortOrder: 4,
    profile: 'print',
    prompts: [
      'large flex banner mockup on a shop front in an Indian market street, daytime, crisp graphics, professional photograph',
      'roll-up standee banner at an exhibition stall with bright lighting, professional event photography',
      'vinyl signage board mounted on a modern store exterior, clean graphics, daylight photograph',
    ],
    describe: (name) =>
      `${name} designed with bold, legible type so your message stays readable from across the street.`,
    sizes: ['6 × 3 ft', '8 × 4 ft', 'Custom size'],
    paperTypes: ['Frontlit flex', 'Backlit flex', 'Vinyl media', 'Sunboard 5 mm'],
    finishes: ['Eyelets', 'Pipe and loop', 'Pasting', 'Lamination'],
    minQuantity: 1,
    tags: ['Outdoor', 'Large format'],
    items: [
      'Flex Banners',
      'Vinyl Banners',
      'Shop Front Banners',
      'Advertising Hoardings',
      'Backdrop Designs',
      'Event Banners',
      'Roll-up Standees',
      'X-Banners',
      'Promotional Boards',
      'Sunboard Designs',
      'Direction Boards',
      'Signage Designs',
      'Vehicle Graphics',
      'Shop Signboard Designs',
    ],
    overrides: {
      'Flex Banners': { featured: true },
      'Roll-up Standees': { featured: true },
    },
  },
  {
    id: 'packaging',
    name: 'Packaging & Label Design',
    shortName: 'Packaging',
    description: 'Packaging that gives every product a confident first impression.',
    accent: 'sage',
    sortOrder: 5,
    profile: 'print',
    prompts: [
      'product packaging boxes and paper bag mockup on a light studio background with minimal branding and soft shadows',
      'sweet box and food packaging design mockup in warm colours, professional product photography',
      'bottle labels and product stickers applied to jars on a clean studio surface, soft lighting',
    ],
    describe: (name) =>
      `${name} planned around your product's shelf presence, with clear information and a look customers trust.`,
    sizes: ['Custom size', '2 × 3 in', 'Round', 'Square'],
    paperTypes: ['Art card', 'Kraft board', 'Chromo paper', 'Transparent sticker sheet'],
    finishes: ['Matte', 'Gloss', 'Die cut', 'Waterproof lamination'],
    minQuantity: 100,
    tags: ['Packaging', 'Brand-led'],
    items: [
      'Product Packaging',
      'Box Packaging',
      'Food Packaging',
      'Sweet Box Design',
      'Carry Bag Design',
      'Paper Bag Design',
      'Product Labels',
      'Bottle Labels',
      'Sticker Design',
      'Barcode Labels',
      'Shipping Labels',
      'Product Tags',
      'Hang Tags',
      'Packaging Sleeves',
      'Custom Packaging Artwork',
    ],
    overrides: {
      'Product Labels': { featured: true },
      'Box Packaging': { featured: true },
    },
  },
  {
    id: 'publishing',
    name: 'Books & Publishing',
    shortName: 'Publishing',
    description: 'Covers, layouts and print-ready pages with editorial polish.',
    accent: 'sand',
    sortOrder: 6,
    profile: 'print',
    prompts: [
      'hardcover book cover mockup with elegant typography on a wooden table, soft daylight, publishing product photo',
      'open magazine spread with a strong editorial layout, high end print photography',
      'wall calendar and table calendar designs on a minimal desk, clean styling, product photograph',
    ],
    describe: (name) =>
      `${name} laid out for comfortable reading, with consistent typography and a cover that earns a second look.`,
    sizes: ['A4', 'A5', 'A6', 'Custom size'],
    paperTypes: ['Book paper 70 GSM', 'Maplitho 90 GSM', 'Art paper 130 GSM', 'Board cover'],
    finishes: ['Matte lamination', 'Gloss lamination', 'Perfect binding', 'Centre stitch'],
    minQuantity: 25,
    tags: ['Editorial', 'Layout'],
    items: [
      'Book Cover Design',
      'Book Layout Design',
      'Magazine Design',
      'Magazine Covers',
      'Newspaper Layouts',
      'Notebook Covers',
      'Diary Covers',
      'Calendar Design',
      'Wall Calendars',
      'Table Calendars',
      'Educational Books',
      'School Notebooks',
      'Religious Books',
      'Booklets',
      'Manuals',
      'E-book Covers',
    ],
    overrides: {
      'Book Cover Design': { featured: true },
      'Wall Calendars': { featured: true },
    },
  },
  {
    id: 'education',
    name: 'School & Educational Printing',
    shortName: 'Education',
    description: 'Clear, practical print for schools, coaching centres and learners.',
    accent: 'sky',
    sortOrder: 7,
    profile: 'print',
    prompts: [
      'school prospectus and diary beside a framed certificate on a study desk, clean layout, daylight photograph',
      'student ID cards and admission form set arranged on a neutral surface, professional product photo',
      'school banners and educational charts in a bright classroom, editorial photograph',
    ],
    describe: (name) =>
      `${name} designed for everyday institutional use — practical, legible and easy to reprint in batches.`,
    sizes: ['A4', 'A5', 'ID card 3.375 × 2.125 in', 'Custom size'],
    paperTypes: ['Maplitho 90 GSM', 'Art card 300 GSM', 'Certificate paper', 'PVC card'],
    finishes: ['Matte', 'Gloss', 'Lamination', 'Numbering'],
    minQuantity: 100,
    tags: ['Education', 'Batch printing'],
    items: [
      'School ID Cards',
      'Student ID Cards',
      'Certificates',
      'Mark Sheets',
      'School Diaries',
      'Admission Forms',
      'School Prospectus',
      'School Brochures',
      'School Event Posters',
      'Examination Papers',
      'Question Papers',
      'Worksheets',
      'School Banners',
      'Educational Charts',
    ],
    overrides: {
      Certificates: { featured: true },
      'School Prospectus': { featured: true },
    },
  },
  {
    id: 'medical',
    name: 'Hospital & Medical Stationery',
    shortName: 'Medical',
    description: 'Professional, dependable formats for clinics and healthcare teams.',
    accent: 'mint',
    sortOrder: 8,
    profile: 'print',
    prompts: [
      'clinic prescription pad and hospital letterhead on a clean desk, medical stationery, soft daylight',
      'patient registration forms and medical report formats neatly stacked, professional product photo',
      'medical brochure and appointment card set on a light background, clean studio lighting',
    ],
    describe: (name) =>
      `${name} designed for quick, accurate use at the desk, with clear fields and a calm, professional look.`,
    sizes: ['A5', 'A4', 'A6', 'Custom size'],
    paperTypes: ['Maplitho 70 GSM', 'Bond paper 100 GSM', 'NCR carbonless', 'Art paper 130 GSM'],
    finishes: ['Single colour', 'Two colour', 'Padding and numbering', 'Lamination'],
    minQuantity: 100,
    tags: ['Medical', 'Practical'],
    items: [
      'Hospital ID Cards',
      'Doctor Prescription Pads',
      'Prescription Books',
      'Patient Registration Forms',
      'Medical Report Formats',
      'Medical Bill Books',
      'Appointment Cards',
      'Hospital Letterheads',
      'Medical Brochures',
      'Health Awareness Posters',
      'Medicine Labels',
      'Medical Camp Banners',
    ],
    overrides: {
      'Doctor Prescription Pads': { featured: true },
      'Hospital Letterheads': { featured: true },
    },
  },
  {
    id: 'digital',
    name: 'Social Media & Digital Design',
    shortName: 'Digital',
    description: 'Scroll-stopping creative made for your digital presence.',
    accent: 'rose',
    sortOrder: 9,
    profile: 'digital',
    prompts: [
      'vibrant instagram post designs shown on a smartphone screen mockup, bold typography, coral and charcoal colour palette',
      'logo design and brand identity presentation displayed on a screen in a minimal studio setup',
      'grid of social media advertisement creatives on a dark background, digital design showcase',
    ],
    describe: (name) =>
      `${name} designed for the platform it lives on — correct sizes, clear hierarchy and a look that matches your brand.`,
    sizes: ['1080 × 1080 px', '1080 × 1350 px', '1080 × 1920 px', '1920 × 1080 px'],
    paperTypes: ['Not applicable — digital delivery'],
    finishes: ['PNG export', 'JPG export', 'Editable master file', 'Layered PSD'],
    tags: ['Digital', 'Social ready'],
    items: [
      'Instagram Posts',
      'Instagram Stories',
      'Facebook Posts',
      'YouTube Thumbnails',
      'YouTube Channel Banners',
      'Social Media Advertisements',
      'Business Promotion Posts',
      'Festival Greeting Posts',
      'Digital Invitation Cards',
      'WhatsApp Promotional Posters',
      'Digital Banners',
      'Logo Design',
      'Brand Identity Design',
      'Brand Guidelines',
      'Business Presentation Design',
    ],
    overrides: {
      'Instagram Posts': { featured: true },
      'Logo Design': { featured: true },
    },
  },
  {
    id: 'festivals',
    name: 'Festival & Special Occasion Designs',
    shortName: 'Festivals',
    description: 'Vibrant artwork for every celebration on the calendar.',
    accent: 'gold',
    sortOrder: 10,
    profile: 'print',
    prompts: [
      'diwali festival poster design with diyas and warm gold tones, festive typography, vibrant artwork',
      'holi celebration poster with colourful powder and bold type, vibrant graphic design',
      'festival greeting cards and banners with traditional Indian motifs in rich colours, flat lay photograph',
    ],
    describe: (name) =>
      `${name} ready in both print and digital formats, so you can greet customers everywhere they follow you.`,
    sizes: ['A4', 'A3', '1080 × 1080 px', 'Custom size'],
    paperTypes: ['170 GSM art paper', '300 GSM art card', 'Not applicable — digital delivery'],
    finishes: ['Matte', 'Gloss', 'Lamination', 'Digital JPG'],
    minQuantity: 25,
    tags: ['Seasonal', 'Festive'],
    items: [
      'Diwali Posters',
      'Holi Posters',
      'Eid Greetings',
      'Christmas Greetings',
      'New Year Greetings',
      'Independence Day Designs',
      'Republic Day Designs',
      'Raksha Bandhan Designs',
      'Navratri Posters',
      'Ganesh Chaturthi Posters',
      'Durga Puja Posters',
      'Festival Banners',
      'Festival Invitation Cards',
      'Custom Greeting Cards',
    ],
    overrides: {
      'Diwali Posters': { featured: true },
      'Festival Banners': { featured: true },
    },
  },
  {
    id: 'printing',
    name: 'Printing Services',
    shortName: 'Printing',
    description: 'From a single card to a full campaign, printed properly.',
    accent: 'plum',
    sortOrder: 11,
    profile: 'print',
    prompts: [
      'offset printing press running colourful printed sheets, industrial print shop photograph',
      'digital printing machine producing large format prints in a modern print shop, photograph',
      'stacks of freshly printed brochures and business cards in a print workshop, professional photo',
    ],
    describe: (name) =>
      `${name} handled end to end by the studio — file preparation, proofing and the run itself.`,
    sizes: ['A4', 'A3', 'A5', '12 × 18 in', 'Custom size'],
    paperTypes: ['Maplitho', 'Art paper', 'Art card', 'Bond paper', 'Flex media'],
    finishes: ['Matte', 'Gloss', 'Lamination', 'Binding'],
    minQuantity: 50,
    tags: ['Printing', 'In-house'],
    items: [
      'Offset Printing',
      'Digital Printing',
      'Screen Printing',
      'Multi-colour Printing',
      'Colour Photocopying',
      'Black and White Printing',
      'Large Format Printing',
      'Invitation Card Printing',
      'Business Card Printing',
      'Brochure Printing',
      'Poster Printing',
      'Flex Printing',
      'Sticker Printing',
      'Book Printing',
      'Calendar Printing',
      'Custom Paper Printing',
    ],
    overrides: {
      'Offset Printing': { featured: true },
      'Large Format Printing': { featured: true },
    },
  },
  {
    id: 'custom',
    name: 'Custom Graphic Design Services',
    shortName: 'Custom',
    description: 'Original ideas shaped around your brand and your brief.',
    accent: 'peach',
    sortOrder: 12,
    profile: 'print',
    prompts: [
      'designer sketching logo concepts and typography at a studio desk with colour swatches, photograph',
      'restaurant menu card design mockup on a dark table with elegant typography, product photograph',
      'printed infographic and certificate design sheets fanned out on a designer desk, top down photograph',
    ],
    describe: (name) =>
      `${name} created from scratch around your brief — original artwork, not a recoloured template.`,
    sizes: ['A4', 'A5', 'Custom size', 'Vector master'],
    paperTypes: ['Art card', 'Art paper', 'Not applicable — digital delivery'],
    finishes: ['Matte', 'Gloss', 'Lamination', 'Print-ready PDF'],
    minQuantity: 1,
    tags: ['Custom', 'Original artwork'],
    items: [
      'Logo Design',
      'Brand Identity',
      'Custom Illustration',
      'Photo Editing',
      'Background Removal',
      'Image Retouching',
      'Typography Design',
      'Vector Artwork',
      'Custom Artwork',
      'Menu Card Design',
      'Restaurant Menu Design',
      'Product Advertisement Design',
      'Infographic Design',
      'Certificate Design',
      'Custom Print Design',
    ],
    overrides: {
      'Logo Design': { featured: true },
      'Menu Card Design': { featured: true },
    },
  },
];

export const categories: Category[] = categorySeeds.map((seed) => ({
  id: seed.id,
  name: seed.name,
  shortName: seed.shortName,
  description: seed.description,
  accent: seed.accent,
  status: 'active',
  sortOrder: seed.sortOrder,
}));

/** Printing questions are derived from the product's own options, then editable in the admin. */
export function buildPrintOptions(
  profile: 'print' | 'digital',
  options: { sizes: string[]; paperTypes: string[]; finishes: string[]; minQuantity?: number },
): PrintOptionGroup[] {
  const quantity: PrintOptionGroup = {
    id: 'quantity',
    label: profile === 'digital' ? 'How many versions or sizes?' : 'Quantity required',
    kind: 'quantity',
    required: true,
    defaultValue: String(options.minQuantity ?? 100),
    unit: profile === 'digital' ? 'designs' : 'pieces',
  };

  if (profile === 'digital') {
    return [
      quantity,
      { id: 'outputSize', label: 'Output size', kind: 'choice', required: true, choices: options.sizes, defaultValue: options.sizes[0] },
      { id: 'fileFormat', label: 'File format', kind: 'choice', required: true, choices: options.finishes, defaultValue: options.finishes[0] },
      { id: 'usage', label: 'Where will it be used?', kind: 'choice', required: false, choices: ['Instagram', 'Facebook', 'WhatsApp status', 'Website', 'Print as well'] },
    ];
  }

  return [
    quantity,
    { id: 'paperSize', label: 'Paper size', kind: 'choice', required: true, choices: options.sizes, defaultValue: options.sizes[0] },
    { id: 'paperType', label: 'Paper type', kind: 'choice', required: true, choices: options.paperTypes, defaultValue: options.paperTypes[0] },
    { id: 'finish', label: 'Finish', kind: 'choice', required: true, choices: options.finishes, defaultValue: options.finishes[0] },
    { id: 'sides', label: 'Printing sides', kind: 'choice', required: true, choices: ['Single sided', 'Double sided'] },
    { id: 'colour', label: 'Colour mode', kind: 'choice', required: true, choices: ['Full colour', 'Black & white'] },
  ];
}

export function defaultPrintOptionsFor(product: Pick<Product, 'categoryId' | 'sizes' | 'paperTypes' | 'finishes' | 'minQuantity'>): PrintOptionGroup[] {
  const profile = product.categoryId === 'digital' ? 'digital' : 'print';
  return buildPrintOptions(profile, product);
}

export const products: Product[] = categorySeeds.flatMap((seed) => {
  const profile = seed.profile;
  return seed.items.map((item, index) => {
    const override = seed.overrides?.[item] ?? {};
    const sizes = override.sizes ?? seed.sizes;
    const paperTypes = override.paperTypes ?? seed.paperTypes;
    const finishes = override.finishes ?? seed.finishes;
    const minQuantity = 'minQuantity' in override ? override.minQuantity : seed.minQuantity;
    const record: Product = {
      id: `${seed.id}-${slugify(item)}`,
      name: item,
      categoryId: seed.id,
      description: override.description ?? seed.describe(item),
      image: studioImage(seed.prompts[index % seed.prompts.length], 'landscape_4_3'),
      tags: override.tags ?? seed.tags,
      sizes,
      paperTypes,
      finishes,
      minQuantity,
      featured: override.featured ?? index === 0,
      status: 'active',
      printOptions: buildPrintOptions(profile, { sizes, paperTypes, finishes, minQuantity }),
    };
    return record;
  });
});

export const sampleCatalogueSummary = {
  categoryCount: categories.length,
  productCount: products.length,
};
