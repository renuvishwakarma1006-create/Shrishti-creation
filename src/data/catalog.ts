export type Category = {
  id: string;
  name: string;
  shortName: string;
  description: string;
  count: number;
  accent: string;
};

export type Product = {
  id: string;
  name: string;
  categoryId: string;
  description: string;
  image: string;
  tags: string[];
  sizes: string[];
  options: string[];
  featured?: boolean;
};

export type DesignTemplate = {
  id: string;
  name: string;
  productId: string;
  categoryId: string;
  image: string;
  style: string;
  editable: string[];
};

export const categories: Category[] = [
  { id: 'weddings', name: 'Wedding & Invitations', shortName: 'Invitations', description: 'Thoughtful stationery for your once-in-a-lifetime moments.', count: 17, accent: 'peach' },
  { id: 'business', name: 'Business Stationery', shortName: 'Business', description: 'Sharp, consistent essentials that make your business memorable.', count: 18, accent: 'ink' },
  { id: 'marketing', name: 'Marketing & Advertising', shortName: 'Marketing', description: 'Creative collateral built to be noticed and remembered.', count: 16, accent: 'coral' },
  { id: 'outdoor', name: 'Flex & Outdoor Printing', shortName: 'Outdoor', description: 'High-impact formats for shops, events and campaigns.', count: 16, accent: 'apricot' },
  { id: 'packaging', name: 'Packaging & Labels', shortName: 'Packaging', description: 'Packaging that gives every product a confident first impression.', count: 15, accent: 'sage' },
  { id: 'publishing', name: 'Books & Publishing', shortName: 'Publishing', description: 'Covers, layouts and print-ready pages with polish.', count: 16, accent: 'sand' },
  { id: 'education', name: 'School & Education', shortName: 'Education', description: 'Clear, practical print for schools and learning spaces.', count: 14, accent: 'sky' },
  { id: 'medical', name: 'Hospital & Medical', shortName: 'Medical', description: 'Professional, dependable formats for healthcare teams.', count: 12, accent: 'mint' },
  { id: 'digital', name: 'Social & Digital Design', shortName: 'Digital', description: 'Scroll-stopping creative made for your digital presence.', count: 15, accent: 'rose' },
  { id: 'festivals', name: 'Festivals & Occasions', shortName: 'Festivals', description: 'Vibrant artwork for every celebration on the calendar.', count: 14, accent: 'gold' },
  { id: 'printing', name: 'Printing Services', shortName: 'Printing', description: 'From a single card to a complete campaign, printed right.', count: 16, accent: 'blue' },
  { id: 'custom', name: 'Custom Graphic Design', shortName: 'Custom', description: 'Original ideas shaped around your brand and your brief.', count: 15, accent: 'plum' },
];

const weddingImage = 'https://images.pexels.com/photos/35629389/pexels-photo-35629389.jpeg?auto=compress&cs=tinysrgb&h=650&w=940';
const stationeryImage = 'https://images.pexels.com/photos/12039616/pexels-photo-12039616.jpeg?auto=compress&cs=tinysrgb&h=650&w=940';
const brochureImage = 'https://images.pexels.com/photos/36823601/pexels-photo-36823601.jpeg?auto=compress&cs=tinysrgb&h=650&w=940';
const deskImage = 'https://images.pexels.com/photos/6307/desk-white-design-quote.jpg?auto=compress&cs=tinysrgb&h=650&w=940';
const typographyImage = 'https://images.pexels.com/photos/6660/typography-poster-posters-quote.jpg?auto=compress&cs=tinysrgb&h=650&w=940';
const workspaceImage = 'https://images.pexels.com/photos/7180485/pexels-photo-7180485.jpeg?auto=compress&cs=tinysrgb&h=650&w=940';

export const products: Product[] = [
  { id: 'wedding-invitation', name: 'Wedding Invitation Cards', categoryId: 'weddings', description: 'A beautifully composed invitation that turns your wedding details into a keepsake.', image: weddingImage, tags: ['Most loved', 'Customisable'], sizes: ['5 × 7 in', 'A5', 'Custom'], options: ['Textured paper', 'Matte finish', 'Foil accent'], featured: true },
  { id: 'digital-invitation', name: 'Digital Wedding Invitations', categoryId: 'weddings', description: 'Elegant digital invites made for sharing with every guest in seconds.', image: weddingImage, tags: ['Digital', 'Fast turnaround'], sizes: ['1080 × 1920 px', '1080 × 1080 px'], options: ['Animated version', 'Static JPG', 'WhatsApp ready'], featured: true },
  { id: 'business-cards', name: 'Business Cards', categoryId: 'business', description: 'A memorable first touchpoint with premium paper and a confident layout.', image: stationeryImage, tags: ['Business essential', 'Print ready'], sizes: ['3.5 × 2 in', 'Custom'], options: ['300 GSM', '350 GSM', 'Soft-touch finish'], featured: true },
  { id: 'letterheads', name: 'Letterheads', categoryId: 'business', description: 'Consistent, professional letterheads for proposals, invoices and everyday work.', image: deskImage, tags: ['Professional', 'Customisable'], sizes: ['A4', 'A5'], options: ['80 GSM', '100 GSM', 'Digital PDF'], featured: true },
  { id: 'brochures', name: 'Brochures', categoryId: 'marketing', description: 'Clear, persuasive brochures that help customers understand your offer.', image: brochureImage, tags: ['Popular', 'Multi-page'], sizes: ['A4 tri-fold', 'A5 bi-fold', 'Custom'], options: ['Gloss finish', 'Matte finish', 'Crease and fold'], featured: true },
  { id: 'promotional-posters', name: 'Promotional Posters', categoryId: 'marketing', description: 'Bold poster artwork for offers, launches, announcements and events.', image: typographyImage, tags: ['High impact', 'Quick proof'], sizes: ['A4', 'A3', '12 × 18 in'], options: ['170 GSM', '300 GSM', 'Lamination'], featured: true },
  { id: 'flex-banners', name: 'Flex Banners', categoryId: 'outdoor', description: 'Large-format graphics that stay sharp and visible from a distance.', image: workspaceImage, tags: ['Outdoor', 'Large format'], sizes: ['Custom size', '6 × 3 ft', '8 × 4 ft'], options: ['Frontlit flex', 'Eyelets', 'Pipe and loop'], featured: true },
  { id: 'product-labels', name: 'Product Labels', categoryId: 'packaging', description: 'On-brand labels for jars, bottles, boxes and every product in your range.', image: stationeryImage, tags: ['Packaging', 'Brand-led'], sizes: ['Custom shape', '2 × 3 in', 'Round'], options: ['Gloss sticker', 'Matt sticker', 'Die cut'], featured: true },
  { id: 'book-covers', name: 'Book Cover Design', categoryId: 'publishing', description: 'A cover that earns attention on a shelf, screen or in a catalogue.', image: typographyImage, tags: ['Editorial', 'Custom artwork'], sizes: ['A5', 'A4', 'Custom'], options: ['Front only', 'Full wrap', 'Print-ready PDF'] },
  { id: 'school-certificates', name: 'School Certificates', categoryId: 'education', description: 'Official-looking certificates designed to celebrate every achievement.', image: deskImage, tags: ['Education', 'Batch printing'], sizes: ['A4', 'A5', 'Custom'], options: ['Certificate paper', 'Digital master', 'Numbering'] },
  { id: 'prescription-pads', name: 'Doctor Prescription Pads', categoryId: 'medical', description: 'Clean, easy-to-use prescription formats for clinics and practices.', image: stationeryImage, tags: ['Medical', 'Practical'], sizes: ['A5', 'A6', 'Custom'], options: ['NCR duplicate', 'Single colour', 'Numbered'] },
  { id: 'social-posts', name: 'Instagram Posts', categoryId: 'digital', description: 'A consistent visual language for promotions, launches and everyday updates.', image: typographyImage, tags: ['Digital', 'Social ready'], sizes: ['1080 × 1080 px', '1080 × 1350 px'], options: ['Static post', 'Carousel set', 'Editable master'], featured: true },
  { id: 'festival-greetings', name: 'Festival Greeting Posts', categoryId: 'festivals', description: 'Warm, celebratory artwork for festivals, greetings and special announcements.', image: weddingImage, tags: ['Seasonal', 'Social ready'], sizes: ['1080 × 1080 px', 'A4'], options: ['Digital JPG', 'Print poster', 'WhatsApp format'] },
  { id: 'digital-printing', name: 'Digital Printing', categoryId: 'printing', description: 'Short-run printing for urgent, personal and professional requirements.', image: brochureImage, tags: ['Flexible quantity', 'Fast proof'], sizes: ['A4', 'A3', 'Custom'], options: ['Colour', 'Black & white', 'Single or double side'] },
  { id: 'logo-design', name: 'Logo Design', categoryId: 'custom', description: 'A distinctive visual mark with the files and thinking to build a brand around.', image: deskImage, tags: ['Brand essential', 'Original'], sizes: ['Vector master', 'Social kit'], options: ['Concept routes', 'Logo suite', 'Usage guide'], featured: true },
  { id: 'menu-card-design', name: 'Menu Card Design', categoryId: 'custom', description: 'A clear, appetite-building menu that feels like part of your restaurant.', image: brochureImage, tags: ['Hospitality', 'Customisable'], sizes: ['A4', 'A3', 'Folded'], options: ['Matte finish', 'Lamination', 'Print-ready PDF'] },
];

export const templates: DesignTemplate[] = [
  { id: 'marigold-evening', name: 'Marigold Evening', productId: 'wedding-invitation', categoryId: 'weddings', image: weddingImage, style: 'Warm editorial', editable: ['Names', 'Date & time', 'Venue', 'Colour palette'] },
  { id: 'minimal-vows', name: 'Minimal Vows', productId: 'wedding-invitation', categoryId: 'weddings', image: 'https://images.pexels.com/photos/7383513/pexels-photo-7383513.jpeg?auto=compress&cs=tinysrgb&h=650&w=940', style: 'Quiet luxury', editable: ['Names', 'Date', 'RSVP details'] },
  { id: 'studio-mark', name: 'Studio Mark', productId: 'business-cards', categoryId: 'business', image: stationeryImage, style: 'Modern classic', editable: ['Name', 'Role', 'Contact details', 'Logo'] },
  { id: 'shape-your-story', name: 'Shape Your Story', productId: 'business-cards', categoryId: 'business', image: deskImage, style: 'Editorial grid', editable: ['Name', 'Role', 'Colour', 'Contact details'] },
  { id: 'bright-offer', name: 'Bright Offer', productId: 'promotional-posters', categoryId: 'marketing', image: typographyImage, style: 'Bold campaign', editable: ['Headline', 'Offer', 'Call to action', 'Colour'] },
  { id: 'green-table', name: 'Green Table', productId: 'social-posts', categoryId: 'digital', image: brochureImage, style: 'Fresh and tactile', editable: ['Headline', 'Price', 'Product photo', 'Logo'] },
];

export const portfolio = [
  { title: 'A wedding suite with warmth', type: 'Invitation suite', image: weddingImage, accent: 'from-orange-100 to-rose-50' },
  { title: 'Business, made memorable', type: 'Stationery identity', image: stationeryImage, accent: 'from-slate-100 to-stone-50' },
  { title: 'Campaigns that get noticed', type: 'Marketing collateral', image: brochureImage, accent: 'from-amber-100 to-orange-50' },
  { title: 'Make room for good ideas', type: 'Brand design', image: deskImage, accent: 'from-rose-100 to-orange-50' },
];

export const testimonials = [
  { quote: 'Sample testimonial — replace this with a real customer story when you are ready.', name: 'Sample customer', role: 'Wedding stationery' },
  { quote: 'Sample testimonial — replace this with a real customer story when you are ready.', name: 'Sample customer', role: 'Business printing' },
  { quote: 'Sample testimonial — replace this with a real customer story when you are ready.', name: 'Sample customer', role: 'Digital design' },
];
