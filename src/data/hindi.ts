import { HINDI_SHELL } from './hindiShell';
import { HINDI_HOME } from './hindiHome';
import { HINDI_SERVICES } from './hindiServices';
import { HINDI_ORDERS } from './hindiOrders';

/** English sentence -> Hindi. Missing entries fall back to the English text. */
export const HINDI: Record<string, string> = { ...HINDI_SHELL, ...HINDI_HOME, ...HINDI_SERVICES, ...HINDI_ORDERS };
