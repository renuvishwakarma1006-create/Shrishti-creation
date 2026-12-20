import { useLang } from '@/lib/i18n';
import { Breadcrumbs, Container, Eyebrow, Section } from '@/components/ui';
import { ReviewsPanel } from '@/components/Reviews';

export default function ReviewsPage() {
  const { t, tr } = useLang();
  return (
    <Section className="py-10"><Container className="max-w-4xl">
      <div className="mb-6"><Breadcrumbs items={[{ label: tr('Home'), to: '/' }, { label: t('nav.reviews') }]} /></div>
      <Eyebrow>{t('nav.reviews')}</Eyebrow>
      <h1 className="font-display text-4xl font-semibold tracking-[-0.03em] sm:text-5xl">{t('reviews.title')}</h1>
      <p className="mb-8 mt-3 max-w-xl text-sm leading-7 text-[#686a70]">{tr('Tell other customers, and us, how Shrishti Creation Point did. Every review is read by the studio before it is shown. You can also rate any service, portfolio piece or business page.')}</p>
      <ReviewsPanel target="studio" targetId="studio" label="Shrishti Creation Point" />
    </Container></Section>
  );
}
