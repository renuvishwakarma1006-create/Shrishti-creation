import { useServices } from '@/lib/services';
import { EditInCanvaButton } from '@/components/EditInCanva';
import { Container, Eyebrow, LinkButton, Section } from '@/components/ui';

/** Customize with Canva: every service with a Canva size, the steps, and the way back to the order. */
export default function CustomizePage() {
  const { categories, services } = useServices();
  const groups = categories.map((c) => ({ c, items: services.filter((s) => s.categoryId === c.id && s.canva && s.canva.kind === 'custom') })).filter((g) => g.items.length);
  return (
    <>
      <Section className="pb-6 pt-12 sm:pt-16">
        <Container>
          <Eyebrow>Customize with Canva</Eyebrow>
          <h1 className="max-w-3xl font-display text-4xl font-semibold leading-[1] tracking-[-0.03em] sm:text-5xl">Design it yourself.<br /><em className="font-serif font-normal text-[#e42b52]">We print and finish it.</em></h1>
          <ol className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4" data-testid="canva-steps">
            {['Pick what you need below', 'Design it in Canva at the exact size we show', 'Paste your Canva share link into the enquiry', 'We check it, send a quotation, and you approve it'].map((t, i) => (
              <li key={t} className="rounded-2xl border border-[#ebe5de] bg-white p-5"><span className="font-display text-3xl font-semibold text-[#e42b52]">{i + 1}</span><p className="mt-2 text-sm font-semibold leading-6">{t}</p></li>
            ))}
          </ol>
          <p className="mt-5 max-w-2xl text-xs leading-6 text-[#686a70]">Canva opens in a new tab and uses your own Canva account. When you are done, come back and send the share link with your enquiry; it is saved with your order.</p>
        </Container>
      </Section>
      <Section className="py-8"><Container>
        <div className="space-y-10" data-testid="canva-list">
          {groups.map(({ c, items }) => (
            <div key={c.id}>
              <h2 className="font-display text-xl font-semibold">{c.name}</h2>
              <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {items.map((s) => (
                  <div key={s.id} className="flex items-center justify-between gap-3 rounded-2xl border border-[#ebe5de] bg-white p-4">
                    <span className="text-sm font-bold">{s.title}</span>
                    <EditInCanvaButton service={s} label="Open guide" />
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
        <div className="mt-10"><LinkButton variant="outline" href="/quote">Need a custom design instead? Send an enquiry</LinkButton></div>
      </Container></Section>
    </>
  );
}
