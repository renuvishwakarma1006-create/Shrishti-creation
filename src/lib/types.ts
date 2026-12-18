/**
 * Domain types shared by the catalogue, the editor, the enquiry flow and the admin dashboard.
 * These mirror the Supabase schema in `supabase/schema.sql` one-to-one so the sample data and
 * the future database rows stay interchangeable.
 */

export type Status = 'active' | 'inactive';

export type Category = {
  id: string;
  name: string;
  shortName: string;
  description: string;
  accent: string;
  status: Status;
  sortOrder: number;
};

export type PrintOptionKind = 'quantity' | 'choice' | 'text';

/** A single printing question configured by the designer for one product. */
export type PrintOptionGroup = {
  id: string;
  label: string;
  kind: PrintOptionKind;
  required: boolean;
  choices?: string[];
  placeholder?: string;
  defaultValue?: string;
  unit?: string;
};

export type Product = {
  id: string;
  name: string;
  categoryId: string;
  description: string;
  image: string;
  tags: string[];
  sizes: string[];
  paperTypes: string[];
  finishes: string[];
  minQuantity?: number;
  featured: boolean;
  status: Status;
  printOptions: PrintOptionGroup[];
};

/** Values chosen by the customer in the printing step, keyed by PrintOptionGroup id. */
export type PrintSelection = Record<string, string>;

export type TemplateElementKind = 'text' | 'image' | 'shape';

/**
 * A single element of a master template. Elements marked `editable: false` are locked master
 * artwork — customers can never change them.
 */
export type TemplateElement = {
  id: string;
  kind: TemplateElementKind;
  label: string;
  editable: boolean;
  left: number;
  top: number;
  width?: number;
  height?: number;
  angle?: number;
  opacity?: number;
  text?: string;
  fontFamily?: string;
  fontSize?: number;
  fontWeight?: string;
  fontStyle?: 'normal' | 'italic';
  textAlign?: 'left' | 'center' | 'right';
  lineHeight?: number;
  charSpacing?: number;
  fill?: string;
  stroke?: string;
  strokeWidth?: number;
  radius?: number;
  rx?: number;
  src?: string;
  role?: 'logo' | 'photo';
  /** Built-in graphic id (see src/data/graphics.ts); drawn in `fill`. */
  graphic?: string;
  /** Second colour for a diagonal gradient fill on rectangles. */
  fillTo?: string;
};

export type DesignTemplate = {
  id: string;
  name: string;
  productId: string;
  categoryId: string;
  previewImage: string;
  style: string;
  canvasWidth: number;
  canvasHeight: number;
  printWidthMm: number;
  printHeightMm: number;
  bleedMm: number;
  fonts: string[];
  backgroundColor: string;
  elements: TemplateElement[];
  status: Status;
};

/**
 * A customer's own copy of a template. The master template document is never overwritten —
 * every edit is stored here instead.
 */
export type DesignProject = {
  id: string;
  shareToken: string;
  createdAt: string;
  updatedAt: string;
  customerName: string;
  productId: string;
  templateId: string;
  previewDataUrl: string;
  document: unknown;
  printSelection: PrintSelection;
  notes: string;
  status: 'draft' | 'ready';
};

export type EnquiryStatus = 'new' | 'review' | 'quoted' | 'closed';

export type Enquiry = {
  id: string;
  createdAt: string;
  projectId: string | null;
  shareToken: string | null;
  customerName: string;
  customerPhone: string;
  productId: string;
  productName: string;
  templateName: string;
  quantity: string;
  printOptions: { label: string; value: string }[];
  notes: string;
  previewUrl: string;
  /** Link to the product photo the customer was looking at (https or in-site path); '' when there is none. */
  productImage?: string;
  /** Short product description / price note shown to the customer; '' when none. */
  productDetails?: string;
  /** Storage path of a picture of the customer's own design (private bucket; opened from Admin through a signed link). */
  designFile?: string;
  channel: 'whatsapp';
  status: EnquiryStatus;
};

export type PortfolioItem = {
  id: string;
  title: string;
  type: string;
  image: string;
  status: Status;
  sortOrder: number;
};

export type Testimonial = {
  id: string;
  quote: string;
  name: string;
  role: string;
  isSample: boolean;
};

export type WebsiteSettings = {
  studioName: string;
  tagline: string;
  whatsappNumber: string;
  phone: string;
  email: string;
  addressLine1: string;
  addressLine2: string;
  openingHours: string;
  instagramHandle: string;
  instagramUrl: string;
  availableFonts: string[];
};

export type AdminProfile = {
  email: string;
  displayName: string;
  role: 'owner' | 'designer';
};

export type Database = {
  categories: Category[];
  products: Product[];
  templates: DesignTemplate[];
  projects: DesignProject[];
  enquiries: Enquiry[];
  portfolio: PortfolioItem[];
  testimonials: Testimonial[];
  settings: WebsiteSettings;
};

/** Where the currently displayed data comes from — shown in the UI so nothing is misleading. */
export type DataSource = 'sample' | 'supabase';
