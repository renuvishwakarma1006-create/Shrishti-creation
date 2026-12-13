import { studioImage } from '@/lib/images';
import type { PortfolioItem, Testimonial, WebsiteSettings } from '@/lib/types';

/**
 * Studio-level content that is not part of the product catalogue. Contact details come from the
 * studio's existing signage; anything still unconfirmed is clearly marked as a placeholder.
 */

export const defaultSettings: WebsiteSettings = {
  studioName: 'Shrishti Creation Point',
  tagline: 'Creative designs. Professional printing. Your vision, our creation.',
  whatsappNumber: '918435307499',
  phone: '8435307499',
  email: 'ShrishtiCreation99@gmail.com',
  addressLine1: 'Shri Nagar Colony',
  addressLine2: 'Shujalpur mandi, Madhya Pradesh',
  openingHours: 'Monday to Saturday, 10:00 am — 7:00 pm',
  instagramHandle: '@shrishti_creation_sjp',
  instagramUrl: 'https://www.instagram.com/shrishti_creation_sjp',
  availableFonts: ['DM Sans', 'DM Serif Display', 'Georgia', 'Arial', 'Courier New'],
};

export const navigation = [
  { label: 'Home', to: '/' },
  { label: 'All products', to: '/products' },
  { label: 'Categories', to: '/categories' },
  { label: 'Templates', to: '/template-library' },
  { label: 'Video studio', to: '/video-studio' },
  { label: 'Portfolio', to: '/portfolio' },
  { label: 'About', to: '/about' },
  { label: 'Contact', to: '/contact' },
];

export const portfolioItems: PortfolioItem[] = [
  {
    id: 'portfolio-1',
    title: 'A wedding suite with warmth',
    type: 'Invitation suite',
    image: studioImage(
      'wedding invitation suite with marigold toned cards, envelope and wax seal arranged on a textured cream surface, overhead photograph',
      'landscape_4_3',
    ),
    status: 'active',
    sortOrder: 1,
  },
  {
    id: 'portfolio-2',
    title: 'Business, made memorable',
    type: 'Stationery identity',
    image: studioImage(
      'complete corporate stationery set with business cards, letterhead and folder in charcoal and coral, flat lay photograph',
      'landscape_4_3',
    ),
    status: 'active',
    sortOrder: 2,
  },
  {
    id: 'portfolio-3',
    title: 'Campaigns that get noticed',
    type: 'Marketing collateral',
    image: studioImage(
      'promotional poster and flyer set with bold typography pinned on a studio wall, marketing collateral photograph',
      'landscape_4_3',
    ),
    status: 'active',
    sortOrder: 3,
  },
  {
    id: 'portfolio-4',
    title: 'Packaging with shelf presence',
    type: 'Packaging and labels',
    image: studioImage(
      'branded product packaging boxes, paper bag and labels photographed on a light studio background, product photograph',
      'landscape_4_3',
    ),
    status: 'active',
    sortOrder: 4,
  },
  {
    id: 'portfolio-5',
    title: 'Signage that speaks from the street',
    type: 'Outdoor printing',
    image: studioImage(
      'shop front signage and flex banner installed on a small Indian storefront, evening light, photograph',
      'landscape_4_3',
    ),
    status: 'active',
    sortOrder: 5,
  },
  {
    id: 'portfolio-6',
    title: 'Festive greetings, ready to share',
    type: 'Festive creative',
    image: studioImage(
      'festive greeting card and poster designs in warm gold and red tones arranged on a dark surface, product photograph',
      'landscape_4_3',
    ),
    status: 'active',
    sortOrder: 6,
  },
];

/** Sample content — replaced with real customer words once the studio supplies them. */
export const testimonials: Testimonial[] = [
  {
    id: 'testimonial-1',
    quote: 'Sample review — this placeholder will be replaced with a real customer story.',
    name: 'Sample customer',
    role: 'Wedding stationery',
    isSample: true,
  },
  {
    id: 'testimonial-2',
    quote: 'Sample review — this placeholder will be replaced with a real customer story.',
    name: 'Sample customer',
    role: 'Business printing',
    isSample: true,
  },
  {
    id: 'testimonial-3',
    quote: 'Sample review — this placeholder will be replaced with a real customer story.',
    name: 'Sample customer',
    role: 'Festive design',
    isSample: true,
  },
];

export const faqs = [
  {
    question: 'Do you only print the designs shown in the catalogue?',
    answer:
      'The catalogue is a starting point, not a limit. You can choose a listed service, adapt one of our templates in the editor, or send a reference and a rough brief on WhatsApp.',
  },
  {
    question: 'Can I bring my own design or reference?',
    answer:
      'Yes. Share the file or reference on WhatsApp. We check it for print suitability — resolution, colour mode, bleed and safe area — and tell you honestly if anything needs fixing.',
  },
  {
    question: 'How do I receive a quotation?',
    answer:
      'There is no online checkout and no fixed online price. Once you send your requirement, the studio reviews the size, paper, finish and quantity, then shares a personal quotation on WhatsApp.',
  },
  {
    question: 'What happens after I customise a template?',
    answer:
      'Your edits are saved as your own copy of the design — the studio master template is never changed. You can reopen your saved design any time in this browser and continue editing.',
  },
  {
    question: 'Can I edit every part of a template?',
    answer:
      'No, and that is deliberate. Only the fields the designer marked as editable — such as names, dates, venue or your logo — can be changed. The locked elements keep the design looking right.',
  },
  {
    question: 'Is there a minimum quantity?',
    answer:
      'Some printed products carry a minimum quantity because of how they are printed; it is shown on each product page. Digital design work has no minimum.',
  },
  {
    question: 'Do you deliver outside Shujalpur?',
    answer:
      'Local work is handled directly at the studio. For other locations, tell us the delivery address in your enquiry and we will confirm what is possible along with your quotation.',
  },
  {
    question: 'What file will I get for print?',
    answer:
      'For printed jobs we prepare a proper print-ready file at the correct document size, including bleed and safe area where the printer needs it. A screen preview is never used as the final print file.',
  },
];

export const whyChooseUs = [
  {
    title: 'One studio for design and print',
    text: 'Your artwork and your printing come from the same place, so nothing is lost between the design and the press.',
  },
  {
    title: 'Proofs before printing',
    text: 'You approve what you see. Nothing goes to print until the details — spelling, sizes, colours — are confirmed.',
  },
  {
    title: 'Practical print advice',
    text: 'We explain paper, finish and quantity in plain language, and recommend what actually suits your budget and use.',
  },
  {
    title: 'Attention to the small things',
    text: 'Margins, alignment and legibility get checked, because those are the details people notice on a finished piece.',
  },
];

export const howItWorks = [
  { step: '01', title: 'Choose a product', text: 'Browse the catalogue or tell us what you are making and who it is for.' },
  { step: '02', title: 'Select a template', text: 'Start from one of our ready-made directions, or bring your own reference.' },
  { step: '03', title: 'Customise your design', text: 'Edit only the fields we have unlocked — names, dates, text, your logo and photos.' },
  { step: '04', title: 'Preview your design', text: 'Check the proof on screen and confirm the printing details you need.' },
  { step: '05', title: 'Send your enquiry', text: 'Your details open in WhatsApp with everything attached — you press send yourself.' },
];
