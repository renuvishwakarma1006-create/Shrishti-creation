import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { DICTIONARIES, LANGUAGES, type Lang } from '@/data/translations';
import { HINDI } from '@/data/hindi';

const KEY = 'shrishti-lang';
/** Fills `{name}` placeholders. */
export const fill = (text: string, vars?: Record<string, string | number>): string => (vars ? text.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m)) : text);
/** Translates an English sentence to the chosen language; an unknown sentence is shown as written, so a missing translation never breaks a page. */
export const translate = (lang: Lang, text: string, vars?: Record<string, string | number>): string => fill(lang === 'hi' ? HINDI[text] ?? text : text, vars);

type LangValue = { lang: Lang; chosen: boolean; setLang: (lang: Lang) => void; t: (key: string) => string; tr: (text: string, vars?: Record<string, string | number>) => string };
const LangContext = createContext<LangValue | null>(null);

const read = (): Lang | null => {
  try {
    const value = window.localStorage.getItem(KEY);
    return LANGUAGES.some((l) => l.code === value) ? (value as Lang) : null;
  } catch { return null; }
};

export function LangProvider({ children }: { children: ReactNode }) {
  const [stored, setStored] = useState<Lang | null>(read);
  const lang = stored ?? 'en';
  useEffect(() => { document.documentElement.lang = lang; }, [lang]);
  const setLang = useCallback((next: Lang) => {
    setStored(next);
    try { window.localStorage.setItem(KEY, next); } catch { /* private mode: keep it for this visit only */ }
  }, []);
  const t = useCallback((key: string) => DICTIONARIES[lang][key] ?? DICTIONARIES.en[key] ?? key, [lang]);
  const tr = useCallback((text: string, vars?: Record<string, string | number>) => translate(lang, text, vars), [lang]);
  const value = useMemo(() => ({ lang, chosen: stored !== null, setLang, t, tr }), [lang, stored, setLang, t, tr]);
  return <LangContext.Provider value={value}>{children}</LangContext.Provider>;
}

export function useLang(): LangValue {
  const value = useContext(LangContext);
  if (!value) throw new Error('useLang must be used inside LangProvider');
  return value;
}
