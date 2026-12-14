import { useEffect, useState } from 'react';
import { Star, X } from 'lucide-react';
import { Link, useRouter } from '@/lib/router';
import { useAuth } from '@/lib/auth';
import { useLang } from '@/lib/i18n';
import { submitReview, useReviews, type ReviewTarget } from '@/lib/reviews';
import { Button, StateMessage, TextArea, TextInput } from '@/components/ui';

export function Stars({ value, size = 16 }: { value: number; size?: number }) {
  return (
    <span className="inline-flex" role="img" aria-label={`${value} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => <Star key={n} size={size} className={n <= Math.round(value) ? 'fill-[#f5a524] text-[#f5a524]' : 'text-[#d9d2c8]'} />)}
    </span>
  );
}

function StarInput({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  return (
    <div role="radiogroup" aria-label="Rating" className="flex gap-1">
      {[1, 2, 3, 4, 5].map((n) => (
        <button key={n} type="button" role="radio" aria-checked={value === n} aria-label={`${n} star${n > 1 ? 's' : ''}`} onClick={() => onChange(n)} className="rounded p-0.5 transition hover:scale-110">
          <Star size={28} className={n <= value ? 'fill-[#f5a524] text-[#f5a524]' : 'text-[#cfc7bc]'} />
        </button>
      ))}
    </div>
  );
}

/** Reviews and rating for one thing (the studio, a service, a portfolio piece or a business type). Only reviews the studio approved are shown. */
export function ReviewsPanel({ target, targetId, label, compact = false }: { target: ReviewTarget; targetId: string; label: string; compact?: boolean }) {
  const { t } = useLang();
  const auth = useAuth();
  const { state, reload } = useReviews(target, targetId, auth.user?.id);
  const [rating, setRating] = useState(0);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: 'error' | 'success'; text: string } | null>(null);

  useEffect(() => { if (state.mine) { setRating(state.mine.rating); setTitle(state.mine.title); setBody(state.mine.body); } }, [state.mine]);

  const onSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!auth.user) return;
    setBusy(true); setMessage(null);
    const result = await submitReview({ userId: auth.user.id, displayName: auth.displayName, target, targetId, rating, title, body });
    setBusy(false);
    if (result.ok) { setMessage({ tone: 'success', text: t('reviews.thanks') }); reload(); } else setMessage({ tone: 'error', text: result.error ?? 'Something went wrong.' });
  };

  const { summary } = state;
  const ld = summary.count > 0 ? { '@context': 'https://schema.org', '@type': target === 'studio' ? 'Organization' : 'Service', name: label, aggregateRating: { '@type': 'AggregateRating', ratingValue: summary.average, reviewCount: summary.count, bestRating: 5, worstRating: 1 } } : null;

  return (
    <section aria-label={t('reviews.title')} className={compact ? '' : 'rounded-[1.5rem] border border-[#ebe5de] bg-white p-6 sm:p-8'} data-testid="reviews-panel">
      {ld ? <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} /> : null}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-xl font-semibold tracking-[-0.02em]">{t('reviews.title')}</h2>
        {summary.count > 0 ? <p className="flex items-center gap-2 text-sm font-bold"><Stars value={summary.average} /> {summary.average.toFixed(1)} <span className="text-xs font-semibold text-[#8a8b90]">{t('reviews.avg')} {summary.count}</span></p> : null}
      </div>

      {state.status === 'loading' ? <p className="mt-4 text-sm text-[#8a8b90]">…</p> : null}
      {state.status === 'unavailable' ? <p className="mt-4 text-sm text-[#8a8b90]">Reviews will open here shortly.</p> : null}
      {state.status === 'sample' ? <p className="mt-4 text-sm text-[#8a8b90]">Reviews are shown on the live site once customers have written them.</p> : null}
      {state.status === 'ready' && state.items.length === 0 ? <p className="mt-4 text-sm text-[#686a70]">{t('reviews.empty')}</p> : null}

      {state.items.length ? (
        <ul className="mt-5 grid gap-4 sm:grid-cols-2">
          {state.items.slice(0, compact ? 4 : 30).map((r) => (
            <li key={r.id} className="rounded-2xl bg-[#faf8f5] p-4">
              <Stars value={r.rating} size={14} />
              {r.title ? <p className="mt-2 text-sm font-bold">{r.title}</p> : null}
              {r.body ? <p className="mt-1 text-sm leading-6 text-[#4f5157]">{r.body}</p> : null}
              <p className="mt-2 text-[11px] font-semibold text-[#8a8b90]">{r.displayName} · {new Date(r.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</p>
            </li>
          ))}
        </ul>
      ) : null}

      {state.status === 'ready' ? (
        auth.user ? (
          <form onSubmit={onSubmit} className="mt-6 space-y-3 border-t border-[#f0eae2] pt-5">
            <p className="text-sm font-bold">{t('reviews.rate')}</p>
            <div><p className="mb-1 text-[11px] font-semibold text-[#8a8b90]">{t('reviews.yourRating')}</p><StarInput value={rating} onChange={setRating} /></div>
            <TextInput value={title} maxLength={120} placeholder="Title (optional)" aria-label="Review title" onChange={(e) => setTitle(e.target.value)} />
            <TextArea value={body} maxLength={1500} rows={3} placeholder={t('reviews.yourWords')} aria-label="Your review" onChange={(e) => setBody(e.target.value)} />
            {message ? <StateMessage tone={message.tone}>{message.text}</StateMessage> : null}
            <Button type="submit" variant="coral" disabled={busy || rating === 0}>{t('reviews.submit')}</Button>
          </form>
        ) : (
          <div className="mt-6 border-t border-[#f0eae2] pt-5"><Link to="/login" className="button-outline">{t('reviews.login')}</Link></div>
        )
      ) : null}
    </section>
  );
}

const NUDGE_KEY = 'shrishti-review-nudge';
/** A polite, dismissible prompt that keeps asking for a rating: after 20 seconds on any public page, and again each day until the customer has rated. */
export function ReviewNudge() {
  const { t } = useLang();
  const { path } = useRouter();
  const [show, setShow] = useState(false);
  const hidden = /^\/(admin|login|signup|forgot-password|reset-password|reviews|preview|enquiry)/.test(path);
  useEffect(() => {
    if (hidden) { setShow(false); return undefined; }
    let until = 0;
    try { until = Number(window.localStorage.getItem(NUDGE_KEY) ?? 0); } catch { /* ignore */ }
    if (until > Date.now()) return undefined;
    const timer = window.setTimeout(() => setShow(true), 20000);
    return () => window.clearTimeout(timer);
  }, [hidden, path]);
  const dismiss = (days: number) => { setShow(false); try { window.localStorage.setItem(NUDGE_KEY, String(Date.now() + days * 86400000)); } catch { /* ignore */ } };
  if (!show || hidden) return null;
  return (
    <div role="dialog" aria-label={t('reviews.nudge')} data-testid="review-nudge" className="fixed bottom-4 left-4 z-40 flex max-w-sm items-center gap-3 rounded-2xl border border-[#ebe5de] bg-white p-4 shadow-[0_18px_40px_rgba(30,32,36,0.18)]">
      <Star className="shrink-0 fill-[#f5a524] text-[#f5a524]" size={22} />
      <div className="min-w-0 flex-1">
        <p className="text-xs font-bold leading-5">{t('reviews.nudge')}</p>
        <div className="mt-2 flex gap-2">
          <Link to="/reviews" className="rounded-full bg-[#e42b52] px-3 py-1.5 text-[11px] font-bold text-white" onNavigate={() => dismiss(1)}>{t('reviews.rateNow')}</Link>
          <button type="button" className="rounded-full border border-[#e4ddd4] px-3 py-1.5 text-[11px] font-bold" onClick={() => dismiss(1)}>{t('reviews.later')}</button>
        </div>
      </div>
      <button type="button" aria-label="Close" onClick={() => dismiss(1)} className="self-start text-[#8a8b90]"><X size={15} /></button>
    </div>
  );
}
