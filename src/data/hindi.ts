import { HINDI_SHELL } from './hindiShell';
import { HINDI_HOME } from './hindiHome';

/** English sentence -> Hindi. Missing entries fall back to the English text. */
export const HINDI: Record<string, string> = { ...HINDI_SHELL, ...HINDI_HOME };
