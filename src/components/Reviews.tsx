import { Star } from 'lucide-react';
import { useLang } from '@/lib/i18n';
import { useReviews, type ReviewTarget } from '@/lib/reviews';

export function Stars({ value, size = 16 }: { value: number; size?: number }) {
  const { tr } = useLang();
  return (
    <span className="inline-flex" role="img" aria-label={tr('{n} out of 5 stars', { n: value })}>
      {[1, 2, 3, 4, 5].map((n) => <Star key={n} size={size} className={n <= Math.round(value) ? 'fill-[#f5a524] text-[#f5a524]' : 'text-[#d9d2c8]'} />)}
    </span>
  );
}

/** Reviews and rating for one thing (the studio, a service, a portfolio piece or a business type). Only reviews the studio approved are shown. */
export function ReviewsPanel({ target, targetId, label, compact = false }: { target: ReviewTarget; targetId: string; label: string; compact?: boolean }) {
  const { t, tr, lang } = useLang();
  const { state } = useReviews(target, targetId, undefined);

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
      {state.status === 'unavailable' ? <p className="mt-4 text-sm text-[#8a8b90]">{tr('Reviews will open here shortly.')}</p> : null}
      {state.status === 'sample' ? <p className="mt-4 text-sm text-[#8a8b90]">{tr('Reviews are shown on the live site once customers have written them.')}</p> : null}
      {state.status === 'ready' && state.items.length === 0 ? <p className="mt-4 text-sm text-[#686a70]">{t('reviews.empty')}</p> : null}

      {state.items.length ? (
        <ul className="mt-5 grid gap-4 sm:grid-cols-2">
          {state.items.slice(0, compact ? 4 : 30).map((r) => (
            <li key={r.id} className="rounded-2xl bg-[#faf8f5] p-4">
              <Stars value={r.rating} size={14} />
              {r.title ? <p className="mt-2 text-sm font-bold">{r.title}</p> : null}
              {r.body ? <p className="mt-1 text-sm leading-6 text-[#4f5157]">{r.body}</p> : null}
              <p className="mt-2 text-[11px] font-semibold text-[#8a8b90]">{r.displayName} · {new Date(r.createdAt).toLocaleDateString(lang === 'hi' ? 'hi-IN' : 'en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</p>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}

