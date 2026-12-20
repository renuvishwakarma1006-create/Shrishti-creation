import { HINDI } from '../data/hindi';

/** Fills `{name}` placeholders. */
export const fill = (text: string, vars?: Record<string, string | number>): string => (vars ? text.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m)) : text);
/** Translates an English sentence to the chosen language; an unknown sentence is shown as written, so a missing translation never breaks a page. */
export const translate = (lang: string, text: string, vars?: Record<string, string | number>): string => fill(lang === 'hi' ? HINDI[text] ?? text : text, vars);
