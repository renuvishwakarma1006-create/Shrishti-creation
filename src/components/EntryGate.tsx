import { Globe, LogIn, UserPlus } from 'lucide-react';
import { Link, useRouter } from '@/lib/router';
import { useAuth } from '@/lib/auth';
import { useLang } from '@/lib/i18n';
import { LANGUAGES } from '@/data/translations';
import { BrandMark } from '@/components/ui';

/** Pages that stay open without an account: sign-in itself, private links the studio sends, legal pages and the studio area. */
const OPEN = /^\/(login|signup|forgot-password|reset-password|preview|enquiry|admin|privacy|terms|canva)(\/|$)/;

/**
 * Asks every visitor to choose a language and sign in before using the website.
 * Only active when accounts exist (Supabase configured). The page itself stays rendered underneath so search engines can still read it.
 */
export function EntryGate() {
  const auth = useAuth();
  const { path } = useRouter();
  const { lang, setLang, t } = useLang();
  if (!auth.available || !auth.ready || auth.user || auth.recovering || OPEN.test(path)) return null;
  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center overflow-y-auto bg-[#1e2024]/70 p-4 backdrop-blur-md" role="dialog" aria-modal="true" aria-labelledby="gate-title" data-testid="entry-gate">
      <div className="w-full max-w-lg rounded-[2rem] bg-[#fbfaf8] p-7 shadow-[0_30px_80px_rgba(0,0,0,0.35)] sm:p-9">
        <span className="inline-flex"><BrandMark /></span>
        <h1 id="gate-title" className="mt-6 font-display text-3xl font-semibold leading-tight tracking-[-0.03em]">{t('gate.title')}</h1>
        <p className="mt-3 text-sm leading-6 text-[#686a70]">{t('gate.text')}</p>

        <p className="mt-6 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.16em] text-[#8a8b90]"><Globe size={14} /> {t('gate.language')}</p>
        <div className="mt-3 grid grid-cols-2 gap-2" role="radiogroup" aria-label={t('gate.language')}>
          {LANGUAGES.map((l) => (
            <button key={l.code} type="button" role="radio" aria-checked={lang === l.code} onClick={() => setLang(l.code)} data-testid={`gate-lang-${l.code}`} className={`rounded-xl border px-4 py-3 text-left text-sm font-bold transition ${lang === l.code ? 'border-[#e42b52] bg-[#fff0e6] text-[#e42b52]' : 'border-[#e4ddd4] bg-white hover:border-[#e42b52]'}`}>
              {l.native}
              {l.native !== l.english ? <span className="ml-2 text-[11px] font-semibold text-[#8a8b90]">{l.english}</span> : null}
            </button>
          ))}
        </div>
        <p className="mt-2 text-[11px] text-[#99999e]">{t('gate.hint')}</p>

        <div className="mt-7 grid gap-3 sm:grid-cols-2">
          <Link to="/login" className="button-dark justify-center"><LogIn size={15} /> {t('cta.login')}</Link>
          <Link to="/signup" className="button-coral justify-center"><UserPlus size={15} /> {t('cta.signup')}</Link>
        </div>
      </div>
    </div>
  );
}
