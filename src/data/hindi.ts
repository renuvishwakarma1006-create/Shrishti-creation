import { HINDI_SHELL } from './hindiShell';
import { HINDI_HOME } from './hindiHome';
import { HINDI_SERVICES } from './hindiServices';
import { HINDI_ORDERS } from './hindiOrders';
import { HINDI_CATALOG } from './hindiCatalog';
import { HINDI_BUSINESS } from './hindiBusiness';

/** English sentence -> Hindi. Missing entries fall back to the English text. */
export const HINDI: Record<string, string> = { ...HINDI_SHELL, ...HINDI_HOME, ...HINDI_SERVICES, ...HINDI_ORDERS, ...HINDI_CATALOG, ...HINDI_BUSINESS };
