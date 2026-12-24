import { HINDI_SHELL } from './hindiShell';
import { HINDI_HOME } from './hindiHome';
import { HINDI_SERVICES } from './hindiServices';
import { HINDI_ORDERS } from './hindiOrders';
import { HINDI_CATALOG } from './hindiCatalog';
import { HINDI_BUSINESS } from './hindiBusiness';
import { HINDI_GALLERY } from './hindiGallery';
import { HINDI_INFO } from './hindiInfo';
import { HINDI_MISC } from './hindiMisc';
import { HINDI_CHAT } from './hindiChat';
import { HINDI_SAMPLE_PHRASES } from './hindiSamples';
import { HINDI_CATEGORIES } from './hindiCatalogue';
import { SERVICE_CATEGORIES } from './services';
import { BUSINESS_TYPES } from './businesses';

/** Names that already have Hindi elsewhere (categories and business types) so gallery filters, chips and labels follow the language. */
const NAMES: Record<string, string> = {};
SERVICE_CATEGORIES.forEach((c) => { const hi = HINDI_CATEGORIES[c.id]; if (hi) NAMES[c.name] = hi.name; });
BUSINESS_TYPES.forEach((b) => { NAMES[b.name] = b.hindi; });

/** English sentence -> Hindi. Missing entries fall back to the English text. */
export const HINDI: Record<string, string> = { ...NAMES, ...HINDI_SHELL, ...HINDI_HOME, ...HINDI_SERVICES, ...HINDI_ORDERS, ...HINDI_CATALOG, ...HINDI_BUSINESS, ...HINDI_GALLERY, ...HINDI_INFO, ...HINDI_MISC, ...HINDI_CHAT, ...HINDI_SAMPLE_PHRASES };
