import { ArrowUpRight, Mail, MapPin, MessageCircle, Phone } from 'lucide-react';
import { Link } from '@/lib/router';
import { useCatalog } from '@/lib/store';
import { useLang } from '@/lib/i18n';
import { useServices } from '@/lib/services';
import { useTemplates } from '@/lib/templates';
import { mockupDataUri } from '@/lib/mockups';
import { mailLink, telLink, whatsappLink } from '@/lib/whatsapp';
import { BUSINESS_TYPES, findBusiness } from '@/data/businesses';
import { Breadcrumbs, Container, Eyebrow, Reveal, Section } from '@/components/ui';
import { ReviewsPanel } from '@/components/Reviews';
import { EditInCanvaButton } from '@/components/EditInCanva';

export function OwnerCard() {
  const { database } = useCatalog();
  const { t } = useLang();
  const s = database.settings;
  return (
    <aside className="rounded-[1.5rem] bg-[#1e2024] p-6 text-white" aria-label={t('biz.owner')}>
      <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#ffaf70]">{t('biz.owner')}</p>
      <p className="mt-3 font-display text-2xl font-semibold tracking-[-0.02em]">Manoj Vishwakarma</p>
      <p className="text-xs text-white/60">Proprietor, {s.studioName}</p>
      <ul className="mt-5 space-y-3 text-sm">
        <li><a href={telLink(s)} className="flex items-center gap-3 hover:text-[#ffaf70]"><Phone size={16} /> {s.phone}</a></li>
        <li><a href={whatsappLink(s, 'Hello Shrishti Creation Point, I would like to discuss graphics for my business.')} target="_blank" rel="noreferrer" className="flex items-center gap-3 hover:text-[#ffaf70]"><MessageCircle size={16} /> WhatsApp</a></li>
        <li><a href={mailLink(s, 'Business design enquiry')} className="flex items-center gap-3 break-all hover:text-[#ffaf70]"><Mail size={16} /> {s.email}</a></li>
        <li className="flex items-start gap-3"><MapPin size={16} className="mt-0.5 shrink-0" /> <span>{s.addressLine1}, {s.addressLine2}<br /><span className="text-white/60">{s.openingHours}</span></span></li>
      </ul>
    </aside>
  );
}

export function BusinessIndexPage() {
  const { t, lang } = useLang();
  return (
    <>
      <Section className="pb-6 pt-8"><Container>
        <div className="mb-6"><Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: t('biz.title') }]} /></div>
        <Eyebrow>{t('biz.title')}</Eyebrow>
        <h1 className="max-w-3xl font-display text-4xl font-semibold leading-tight tracking-[-0.03em] sm:text-5xl">{t('biz.lead')}</h1>
        <p className="mt-4 max-w-2xl text-sm leading-7 text-[#686a70]">Restaurants, shops, clinics, schools, builders and more. Open your kind of business to see every graphic it usually needs, and order any of them in a minute.</p>
      </Container></Section>
      <Section className="pb-16"><Container>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" data-testid="business-list">
          {BUSINESS_TYPES.map((b, i) => (
            <Reveal key={b.id} delay={i * 25}>
              <Link to={`/business/${b.id}`} className="card-3d group flex h-full flex-col overflow-hidden rounded-[1.25rem] border border-[#ebe5de] bg-white transition hover:shadow-[0_18px_40px_rgba(42,31,24,0.1)]">
                <img src={mockupDataUri(b.name, { kind: b.graphics[0].kind, palette: b.palette, title: b.name, width: 640, height: 420 })} alt="" loading="lazy" className="aspect-[1.5] w-full object-cover" />
                <span className="flex flex-1 flex-col p-5">
                  <span className="font-display text-lg font-semibold tracking-[-0.02em]">{lang === 'hi' ? b.hindi : b.name}</span>
                  <span className="mt-1 text-sm leading-6 text-[#777981]">{b.tagline}</span>
                  <span className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-[#e42b52]">{b.graphics.length} graphics <ArrowUpRight size={13} /></span>
                </span>
              </Link>
            </Reveal>
          ))}
        </div>
        <p className="mt-4 text-[11px] text-[#99999e]">Pictures are sample illustrations, not finished client work.</p>
      </Container></Section>
    </>
  );
}

export function BusinessDetailPage({ id }: { id: string }) {
  const b = findBusiness(id);
  const { t } = useLang();
  const { services } = useServices();
  const templates = useTemplates({ businessId: id });
  if (!b) {
    return <Container className="py-24 text-center"><h1 className="font-display text-3xl font-semibold">Business type not found</h1><Link to="/business" className="button-coral mt-6 inline-flex">All business solutions</Link></Container>;
  }
  return (
    <>
      <Section className="pb-6 pt-8"><Container>
        <div className="mb-6"><Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: t('biz.title'), to: '/business' }, { label: b.name }]} /></div>
        <div className="grid gap-8 lg:grid-cols-[1.4fr_1fr] lg:items-start">
          <div>
            <Eyebrow>{t('biz.title')}</Eyebrow>
            <h1 className="font-display text-4xl font-semibold leading-tight tracking-[-0.03em] sm:text-5xl">{t('biz.graphics')} {b.name.toLowerCase()}</h1>
            <p className="mt-4 max-w-2xl text-sm leading-7 text-[#686a70]">{b.description}</p>
            <Link to={`/quote?intent=order&business=${b.id}`} className="button-coral mt-6 inline-flex">{t('biz.quote')}</Link>
          </div>
          <OwnerCard />
        </div>
      </Container></Section>

      <Section className="pb-12"><Container>
        <h2 className="sr-only">Graphics</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" data-testid="business-graphics">
          {b.graphics.map((gfx, i) => {
            const svc = services.find((s) => s.id === gfx.serviceId);
            return (
              <Reveal key={gfx.title} delay={i * 20}>
                <article className="card-3d overflow-hidden rounded-[1.25rem] border border-[#ebe5de] bg-white">
                  <img src={mockupDataUri(`${b.id}:${gfx.title}`, { kind: gfx.kind, palette: b.palette, title: gfx.title, width: 640, height: 440 })} alt={`${gfx.title} sample for ${b.name}`} loading="lazy" className="aspect-[1.45] w-full object-cover" />
                  <div className="p-5">
                    <h3 className="font-display text-lg font-semibold tracking-[-0.02em]">{gfx.title}</h3>
                    <p className="mt-1 text-xs text-[#8a8b90]">{svc ? svc.title : gfx.serviceId}</p>
                    <div className="mt-4 flex flex-wrap gap-2">
                      <Link to={`/quote?service=${gfx.serviceId}&intent=order`} className="rounded-full bg-[#e42b52] px-4 py-2 text-xs font-bold text-white">{t('cta.order')}</Link>
                      {svc ? <Link to={`/services/${svc.categoryId}/${svc.id}`} className="rounded-full border border-[#e4ddd4] px-4 py-2 text-xs font-bold">Details</Link> : null}
                      {svc?.canva ? <EditInCanvaButton service={svc} title={`${b.name}: ${gfx.title}`} label="Edit in Canva" /> : null}
                    </div>
                  </div>
                </article>
              </Reveal>
            );
          })}
        </div>
        <p className="mt-4 text-[11px] text-[#99999e]">{t('biz.sample')}</p>
      </Container></Section>

      {templates.length ? (
        <Section className="bg-[#f5f1eb] py-12"><Container>
          <h2 className="font-display text-2xl font-semibold tracking-[-0.02em]">Ready templates for {b.name.toLowerCase()}</h2>
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {templates.map((tpl) => (
              <article key={tpl.id} className="overflow-hidden rounded-2xl bg-white">
                {tpl.image ? <img src={tpl.image} alt={tpl.title} loading="lazy" className="aspect-[1.2] w-full object-cover" /> : null}
                <div className="p-4"><h3 className="text-sm font-bold">{tpl.title}</h3>{(() => { const base = services.find((s) => s.categoryId === tpl.categoryId); const canvaBase = services.find((s) => s.categoryId === tpl.categoryId && s.canva); return <div className="mt-3 flex flex-wrap gap-2">{base ? <Link to={`/quote?service=${base.id}&intent=order`} className="rounded-full bg-[#e42b52] px-4 py-2 text-xs font-bold text-white">{t('cta.order')}</Link> : null}{canvaBase ? <EditInCanvaButton service={canvaBase} title={tpl.title} label="Edit in Canva" /> : null}{tpl.canvaUrl ? <a href={tpl.canvaUrl} target="_blank" rel="noreferrer" className="rounded-full border border-[#e4ddd4] px-4 py-2 text-xs font-bold">Open in Canva</a> : null}</div>; })()}</div>
              </article>
            ))}
          </div>
        </Container></Section>
      ) : null}

      <Section className="py-12"><Container className="grid gap-8 lg:grid-cols-[1.4fr_1fr]">
        <ReviewsPanel target="business" targetId={b.id} label={`${b.name} design by Shrishti Creation Point`} />
        <div>
          <h2 className="font-display text-xl font-semibold">Other businesses</h2>
          <ul className="mt-4 flex flex-wrap gap-2">
            {BUSINESS_TYPES.filter((x) => x.id !== b.id).map((x) => <li key={x.id}><Link to={`/business/${x.id}`} className="inline-block rounded-full border border-[#e4ddd4] bg-white px-4 py-2 text-xs font-bold hover:border-[#e42b52] hover:text-[#e42b52]">{x.name}</Link></li>)}
          </ul>
        </div>
      </Container></Section>
    </>
  );
}
