import { useMemo, useRef, useState, type FormEvent } from 'react';
import { ArrowUpRight, Check, MessageCircle, Sparkles } from 'lucide-react';
import { Link, useRouter } from '@/lib/router';
import { randomId, useCatalog } from '@/lib/store';
import { formatPrice, useServices } from '@/lib/services';
import { useLang } from '@/lib/i18n';
import { SERVICES } from '@/data/services';
import { englishTitle, HINDI_SERVICE_TITLES } from '@/data/hindiCatalogue';
import { whatsappLink } from '@/lib/whatsapp';
import { checkPickedFile, uploadDesignPicture } from '@/lib/designUpload';
import { ReviewsPanel } from '@/components/Reviews';
import { addToCart, useFixedPriceIds } from '@/lib/cart';
import type { Service, ServiceCategory } from '@/data/services';
import type { Enquiry } from '@/lib/types';
import { Badge, Breadcrumbs, Container, EmptyState, Eyebrow, Field, LinkButton, Section, Select, StateMessage, TextArea, TextInput } from '@/components/ui';

/** Sample designs are banners, labels and gates of every shape: show the whole design instead of cropping it. */
const fitFor = (src: string) => (src.startsWith('/designs/samples/') || src.startsWith('/designs/cards/') ? 'object-contain bg-[#efece6] p-2' : 'object-cover');

/** Public service catalogue: categories, category pages, service detail, and the quote / order request form. */

function ServiceTile({ service, category }: { service: Service; category?: ServiceCategory }) {
  const { lang } = useLang();
  const accent = category?.accent ?? '#1e2024';
  return (
    <Link to={`/services/${service.categoryId}/${service.id}`} className="group block overflow-hidden rounded-[1.25rem] border border-[#ebe5de] bg-white transition hover:-translate-y-1 hover:shadow-[0_18px_40px_rgba(42,31,24,0.08)]">
      <div className="relative aspect-[1.6] overflow-hidden" style={{ background: `linear-gradient(135deg, ${accent}, ${accent}cc 55%, #ffaf70)` }}>
        {service.image ? <img src={service.image} alt={service.title} loading="lazy" className={`absolute inset-0 h-full w-full ${fitFor(service.image)}`} /> : (
          <span className="absolute bottom-3 left-4 font-display text-4xl font-semibold tracking-[-0.04em] text-white/25">{service.title.slice(0, 1)}</span>
        )}
      </div>
      <div className="p-5">
        <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#99999e]">{category?.name}</p>
        <h3 className="mt-2 font-display text-lg font-semibold leading-tight tracking-[-0.02em]">{service.title}</h3>
        <p className="mt-2 line-clamp-2 text-sm leading-6 text-[#777981]">{service.description}</p>
        <p className="mt-4 flex items-center justify-between text-xs font-bold text-[#e42b52]">{formatPrice(service, lang)} <ArrowUpRight size={14} /></p>
      </div>
    </Link>
  );
}

export function ServicesPage() {
  const { tr } = useLang();
  const { categories, services, source } = useServices();
  const [term, setTerm] = useState('');
  const visible = useMemo(() => {
    const t = term.trim().toLowerCase();
    return t ? services.filter((s) => `${s.title} ${s.description}`.toLowerCase().includes(t)) : services;
  }, [services, term]);
  return (
    <>
      <Section className="pb-8 pt-12 sm:pt-16">
        <Container>
          <Eyebrow>{tr('Our services')}</Eyebrow>
          <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
            <h1 className="max-w-3xl font-display text-4xl font-semibold leading-[0.98] tracking-[-0.03em] sm:text-5xl lg:text-6xl">
              {tr('Design and print,')}<br /><em className="font-serif font-normal text-[#e42b52]">{tr('made to your brief.')}</em>
            </h1>
            <p className="max-w-sm text-sm leading-6 text-[#686a70]">{tr('Pick a service, tell us what you need, and receive a personal quotation. Prices are set by the studio, never guessed online.')}</p>
          </div>
          <input aria-label={tr('Search services')} value={term} onChange={(e) => setTerm(e.target.value)} placeholder={tr('Search services, e.g. wedding, logo, banner')} className="mt-8 w-full max-w-md rounded-full border border-[#e4ddd4] bg-white px-5 py-3 text-sm outline-none focus:border-[#e42b52]" />
        </Container>
      </Section>
      {term ? (
        <Container className="pb-20">
          {visible.length === 0 ? <EmptyState title={tr('No service matches that search.')} text={tr('Try another word or send us your brief.')} action={<LinkButton variant="coral" href="/quote">{tr('Request a quote')}</LinkButton>} /> : (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{visible.map((s) => <ServiceTile key={s.id} service={s} category={categories.find((c) => c.id === s.categoryId)} />)}</div>
          )}
        </Container>
      ) : (
        <Container className="pb-20">
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {categories.map((category) => {
              const list = services.filter((x) => x.categoryId === category.id);
              if (!list.length) return null;
              return (
                <Link key={category.id} to={`/services/${category.id}`} className="group block transition hover:-translate-y-1">
                  <span className="flex min-h-[15rem] flex-col justify-between rounded-[1.5rem] p-6 text-white" style={{ background: `linear-gradient(135deg, ${category.accent}, ${category.accent}cc 60%, #ffaf70)` }}>
                  <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-white/70">{tr('{n} services', { n: list.length })}</span>
                  <span>
                    <h2 id={`cat-${category.id}`} className="font-display text-2xl font-semibold tracking-[-0.02em]">{category.name}</h2>
                    <p className="mt-2 text-sm leading-6 text-white/80">{category.description}</p>
                    <p className="mt-3 line-clamp-2 text-xs text-white/65">{list.slice(0, 4).map((x) => x.title).join(' · ')}…</p>
                    <span className="mt-4 inline-flex items-center gap-1 text-xs font-bold">{tr('Browse')} <ArrowUpRight size={14} /></span>
                  </span>
                  </span>
                </Link>
              );
            })}
          </div>
          <p className="mt-6 text-[11px] text-[#99999e]">{source === 'builtin' ? tr('Showing the studio’s standard service list. Prices are not published online; request a quote.') : ''}</p>
        </Container>
      )}
    </>
  );
}

export function ServiceCategoryPage({ categoryId }: { categoryId: string }) {
  const { tr } = useLang();
  const { categories, services } = useServices();
  const category = categories.find((c) => c.id === categoryId);
  if (!category) return <Container className="py-24 text-center"><EmptyState title={tr('That category was not found.')} text={tr('Browse all services instead.')} action={<LinkButton variant="coral" href="/services">{tr('All services')}</LinkButton>} /></Container>;
  const list = services.filter((s) => s.categoryId === category.id);
  return (
    <>
      <Section className="pb-6 pt-10">
        <Container>
          <Breadcrumbs items={[{ label: tr('Home'), to: '/' }, { label: tr('Services'), to: '/services' }, { label: category.name }]} />
          <h1 className="mt-6 max-w-3xl font-display text-4xl font-semibold leading-[1] tracking-[-0.03em] sm:text-5xl">{category.name}</h1>
          <p className="mt-4 max-w-xl text-base leading-7 text-[#686a70]">{category.description}</p>
        </Container>
      </Section>
      <Container className="pb-20">
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{list.map((s) => <ServiceTile key={s.id} service={s} category={category} />)}</div>
      </Container>
    </>
  );
}

export function ServiceDetailPage({ categoryId, serviceId }: { categoryId: string; serviceId: string }) {
  const { tr, lang } = useLang();
  const { categories, services } = useServices();
  const { database } = useCatalog();
  const service = services.find((s) => s.id === serviceId && s.categoryId === categoryId);
  const category = categories.find((c) => c.id === categoryId);
  if (!service || !category) return <Container className="py-24 text-center"><EmptyState title={tr('That service was not found.')} text={tr('Browse all services instead.')} action={<LinkButton variant="coral" href="/services">{tr('All services')}</LinkButton>} /></Container>;
  const related = services.filter((s) => s.categoryId === categoryId && s.id !== service.id);
  return (
    <>
      <Section className="pb-10 pt-10">
        <Container>
          <Breadcrumbs items={[{ label: tr('Home'), to: '/' }, { label: tr('Services'), to: '/services' }, { label: category.name, to: `/services/${category.id}` }, { label: service.title }]} />
          <div className="mt-8 grid gap-10 lg:grid-cols-[1fr_1fr]">
            <div className="relative aspect-[1.3] overflow-hidden rounded-[1.75rem]" style={{ background: `linear-gradient(135deg, ${category.accent}, ${category.accent}cc 55%, #ffaf70)` }}>
              {service.image ? <img src={service.image} alt={service.title} className={`absolute inset-0 h-full w-full ${fitFor(service.image)}`} /> : <span className="absolute bottom-5 left-6 font-display text-8xl font-semibold tracking-[-0.05em] text-white/25">{service.title.slice(0, 1)}</span>}
            </div>
            <div>
              <Badge tone="coral">{category.name}</Badge>
              <h1 className="mt-4 font-display text-4xl font-semibold leading-[1] tracking-[-0.03em] sm:text-5xl">{service.title}</h1>
              <p className="mt-5 text-base leading-7 text-[#686a70]">{service.description}</p>
              <p className="mt-6 font-display text-2xl font-semibold">{formatPrice(service, lang)}</p>
              {service.deliveryNote ? <p className="mt-3 text-sm text-[#686a70]"><b>{tr('Delivery:')}</b> {service.deliveryNote}</p> : null}
              <p className="mt-1 text-xs text-[#99999e]">{service.priceFrom ? tr('The price is set by the studio. Pay securely online.') : tr('Final price depends on size, quantity, paper and revisions. You approve a quotation before work starts.')}</p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
                <AddToCartButton serviceId={service.id} />
                <LinkButton variant="coral" href={`/quote?service=${service.id}&intent=order`} className="justify-center"><Sparkles size={15} /> {tr('Order this service')}</LinkButton>
                <LinkButton variant="outline" href={`/quote?service=${service.id}`} className="justify-center">{tr('Send an enquiry')}</LinkButton>
                <LinkButton variant="outline" href={`/quote?service=${service.id}&own=1`} className="justify-center">{tr('Send your own design')}</LinkButton>
                <LinkButton variant="outline" href={whatsappLink(database.settings, `Hello ${database.settings.studioName}, I am interested in: ${service.title}`)} external className="justify-center"><MessageCircle size={15} /> {tr('WhatsApp')}</LinkButton>
              </div>
            </div>
          </div>
          <div className="mt-12"><ReviewsPanel target="service" targetId={service.id} label={service.title} /></div>
        </Container>
      </Section>
      {related.length ? (
        <Container className="pb-20">
          <h2 className="mb-5 font-display text-2xl font-semibold tracking-[-0.02em]">{tr('More in {name}', { name: category.name })}</h2>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{related.map((s) => <ServiceTile key={s.id} service={s} category={category} />)}</div>
        </Container>
      ) : null}
    </>
  );
}

/** Design-free enquiry: a customer asks for a quote (optionally with a file link). Sent through the live `submit-enquiry` function. */
export function QuotePage() {
  const { tr, lang } = useLang();
  const { categories, services } = useServices();
  const { database, submitEnquiry } = useCatalog();
  const { query: params } = useRouter();
  const productParam = params.get('product');
  const isOrder = params.get('intent') === 'order';
  const isOwn = params.get('own') === '1';
  const initial = params.get('service') ?? services[0]?.id ?? '';
  const [serviceId, setServiceId] = useState(initial);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [quantity, setQuantity] = useState('');
  const [link, setLink] = useState(() => (params.get('link') ?? '').startsWith('https://') ? params.get('link') ?? '' : '');
  const [notes, setNotes] = useState('');
  const [picture, setPicture] = useState<File | null>(null);
  const [website, setWebsite] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const busyRef = useRef(false);
  const service = services.find((s) => s.id === serviceId);
  const product = productParam ? database.products.find((p) => p.id === productParam) : undefined;
  // What the studio receives stays in English, whatever language the customer is browsing in.
  const seedService = service ? SERVICES.find((x) => x.id === service.id && HINDI_SERVICE_TITLES[x.title] === service.title) ?? service : undefined;
  const subject = product?.name ?? englishTitle(service, SERVICES) ?? 'Custom design';
  const shownSubject = product?.name ?? service?.title ?? tr('Custom design');
  // The product photo and details travel with the enquiry. Only a real link is sent: a picture that exists only
  // inside the page (data:) cannot be opened by the studio, so it is left out.
  const rawImage = product?.image || service?.image || '';
  const productImage = rawImage.startsWith('https://') ? rawImage : rawImage.startsWith('/') && !rawImage.startsWith('//') ? `${window.location.origin}${rawImage}` : '';
  const productDetails = product
    ? (product.description ?? '').trim()
    : seedService ? [seedService.description.trim(), formatPrice(seedService)].filter(Boolean).join(' | ') : '';
  const shownDetails = product ? productDetails : service ? [service.description.trim(), formatPrice(service, lang)].filter(Boolean).join(' | ') : '';
  const shownName = name;
  const shownPhone = phone;

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (busyRef.current) return;
    setError('');
    if (!shownName.trim()) return setError(tr('Please tell us your name.'));
    if (!/^[+]?[0-9 ]{10,16}$/.test(shownPhone.trim())) return setError(tr('Please enter a phone number with 10 to 15 digits.'));
    if (link && !/^https:\/\/\S+$/i.test(link.trim())) return setError(tr('The design link must start with https:// (for example a Google Drive share link).'));
    if (!notes.trim() && !link.trim() && !picture) return setError(tr('Please tell us a little about what you need, or add a design link or picture.'));
    if (isOwn && !link.trim() && !picture) return setError(tr('Please add the link to your design, or a picture of it.'));
    busyRef.current = true; setBusy(true);
    const enquiry: Enquiry = {
      id: randomId(), createdAt: new Date().toISOString(), projectId: null, shareToken: null,
      customerName: shownName.trim(), customerPhone: shownPhone.trim(), productId: product?.id ?? service?.id ?? 'custom',
      productName: subject, templateName: isOrder ? 'Order request' : isOwn ? 'Customer own design' : picture ? 'Customer design picture' : link ? 'Customer design link' : 'Quote request', quantity: quantity.trim(),
      printOptions: [], notes: (isOrder ? '[Order request - awaiting quotation] ' : '') + notes.trim(), previewUrl: link.trim(), productImage, productDetails: productDetails.slice(0, 600), channel: 'whatsapp', status: 'new',
    };
    try {
      if (picture) enquiry.designFile = await uploadDesignPicture(picture, website);
      await submitEnquiry(enquiry, website);
      setDone(true);
    }
    catch (e) { setError(e instanceof Error ? e.message : tr('We could not send your request. Please try again.')); }
    finally { busyRef.current = false; setBusy(false); }
  };

  if (done) {
    return (
      <Container className="py-20 text-center">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#e8f7ee] text-[#1c8a4a]"><Check size={26} /></span>
        <h1 className="mt-6 font-display text-4xl font-semibold tracking-[-0.03em]">{tr('Request received.')}</h1>
        <p className="mx-auto mt-4 max-w-md text-sm leading-6 text-[#686a70]">{tr('The studio will review it and send you a personal quotation. You can also message us directly on WhatsApp.')}</p>
        <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <LinkButton variant="whatsapp" href={whatsappLink(database.settings, `Hello ${database.settings.studioName}, I just sent a quote request for: ${subject}${productImage ? `\nProduct photo: ${productImage}` : ''}`)} external><MessageCircle size={16} /> {tr('Continue on WhatsApp')}</LinkButton>
          <LinkButton variant="outline" href="/services">{tr('Back to services')}</LinkButton>
        </div>
      </Container>
    );
  }
  return (
    <Section className="pt-12 sm:pt-16">
      <Container className="grid gap-12 lg:grid-cols-[0.9fr_1.1fr]">
        <div>
          <Eyebrow>{isOrder ? tr('Order request') : isOwn ? tr('Your own design') : tr('Enquiry and quotation')}</Eyebrow>
          <h1 className="font-display text-4xl font-semibold leading-[1] tracking-[-0.03em] sm:text-5xl">{isOrder ? tr('Place your order request.') : isOwn ? tr('Send us your design.') : tr('Tell us what you need.')}<br /><em className="font-serif font-normal text-[#e42b52]">{isOrder ? tr('We confirm the price first.') : isOwn ? tr('We will check it and quote.') : tr('We will quote for it.')}</em></h1>
          <p className="mt-5 max-w-md text-base leading-7 text-[#686a70]">{tr('There is no online checkout yet. We review your brief, send a quotation, and work starts only after you approve it.')}</p>
          <ul className="mt-6 space-y-2 text-sm text-[#686a70]">
            <li className="flex gap-2"><Check size={15} className="mt-1 shrink-0 text-[#e42b52]" /> {tr('Have your own design? Paste its share link below.')}</li>
            <li className="flex gap-2"><Check size={15} className="mt-1 shrink-0 text-[#e42b52]" /> {tr('Want us to design it? Just describe your idea.')}</li>
            <li className="flex gap-2"><Check size={15} className="mt-1 shrink-0 text-[#e42b52]" /> {tr('Nothing is sent to WhatsApp automatically.')}</li>
          </ul>
        </div>
        <form onSubmit={onSubmit} className="space-y-5 rounded-[1.75rem] border border-[#ebe5de] bg-white p-6 sm:p-8" aria-label={tr('Request a quote')}>
          <div data-testid="enquiry-product" className="flex items-center gap-4 rounded-2xl border border-[#ebe5de] bg-[#faf7f3] p-3">
            {productImage ? <img src={rawImage} alt={shownSubject} className="h-20 w-20 shrink-0 rounded-xl object-cover" /> : <span className="flex h-20 w-20 shrink-0 items-center justify-center rounded-xl bg-[#f0e9e0] font-display text-3xl font-semibold text-[#c9bfb3]">{shownSubject.slice(0, 1)}</span>}
            <div className="min-w-0">
              <p className="text-sm font-bold">{shownSubject}</p>
              {shownDetails ? <p className="mt-1 line-clamp-3 text-xs leading-5 text-[#686a70]">{shownDetails}</p> : null}
              <p className="mt-1 text-[11px] text-[#8a8b90]">{tr('This photo and these details are sent with your enquiry.')}</p>
            </div>
          </div>
          <Field label={tr('Service')}>
            <Select value={product ? '' : serviceId} onChange={(e) => setServiceId(e.target.value)} disabled={Boolean(product)}>
              {product ? <option value="">{product.name}</option> : null}
              {categories.map((c) => (
                <optgroup key={c.id} label={c.name}>{services.filter((s) => s.categoryId === c.id).map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}</optgroup>
              ))}
            </Select>
          </Field>
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label={tr('Your name')}><TextInput value={shownName} onChange={(e) => setName(e.target.value)} autoComplete="name" maxLength={80} /></Field>
            <Field label={tr('Phone (WhatsApp)')}><TextInput value={shownPhone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" autoComplete="tel" placeholder={tr('10 to 15 digits')} /></Field>
          </div>
          <Field label={tr('Quantity or size (optional)')}><TextInput value={quantity} onChange={(e) => setQuantity(e.target.value)} maxLength={100} placeholder={tr('e.g. 500 cards, A4, 6 x 3 ft')} /></Field>
          <Field label={tr('Design link (optional)')} hint={tr('A share link to your design (for example Google Drive), https only.')}><TextInput value={link} onChange={(e) => setLink(e.target.value)} inputMode="url" placeholder="https://drive.google.com/..." /></Field>
          <Field label={tr('Picture of your design (optional)')} hint={tr('PNG, JPG or WebP. Only the studio can see it.')}>
            <input type="file" accept="image/png,image/jpeg,image/webp" data-testid="design-picture" className="block w-full text-xs file:mr-3 file:rounded-full file:border-0 file:bg-[#f0e9e0] file:px-4 file:py-2 file:text-xs file:font-bold"
              onChange={(e) => { const f = e.target.files?.[0] ?? null; if (!f) return setPicture(null); const problem = checkPickedFile(f); if (problem) { setPicture(null); e.target.value = ''; setError(problem); } else { setError(''); setPicture(f); } }} />
          </Field>
          <Field label={tr('Your brief')}><TextArea rows={5} value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={2000} placeholder={tr('Names, dates, colours, language, deadline, anything we should know.')} /></Field>
          <input type="text" tabIndex={-1} autoComplete="off" aria-hidden="true" value={website} onChange={(e) => setWebsite(e.target.value)} className="absolute -left-[9999px] h-0 w-0 opacity-0" name="website" />
          {error ? <StateMessage tone="error">{error}</StateMessage> : null}
          <button type="submit" className="button-coral w-full justify-center" disabled={busy}>{busy ? tr('Sending…') : isOrder ? tr('Send order request') : tr('Send request')}</button>
        </form>
      </Container>
    </Section>
  );
}

/** Pricing explanation and a table of services with their configured starting prices ("Request a quote" when none is set). */
export function PricingPage() {
  const { tr, lang } = useLang();
  const { categories, services } = useServices();
  return (
    <>
      <Section className="pb-8 pt-12 sm:pt-16">
        <Container>
          <Eyebrow>{tr('Pricing')}</Eyebrow>
          <h1 className="max-w-3xl font-display text-4xl font-semibold leading-[0.98] tracking-[-0.03em] sm:text-5xl lg:text-6xl">{tr('Clear steps,')}<br /><em className="font-serif font-normal text-[#e42b52]">{tr('a price you approve first.')}</em></h1>
          <p className="mt-5 max-w-2xl text-base leading-7 text-[#686a70]">{tr('Every job is different: size, quantity, paper, language, number of revisions and deadline all change the cost. We never charge before you have seen and approved a written quotation.')}</p>
          <ol className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {['Send an enquiry', 'We prepare a quotation', 'You approve it', 'Your order is confirmed'].map((t, i) => (
              <li key={t} className="rounded-2xl border border-[#ebe5de] bg-white p-5"><span className="font-display text-3xl font-semibold text-[#e42b52]">{i + 1}</span><p className="mt-2 text-sm font-bold">{tr(t)}</p></li>
            ))}
          </ol>
          <p className="mt-6 max-w-2xl text-sm leading-6 text-[#686a70]">{tr('A quotation can be a fixed price, a starting price, or a custom amount. It can include quantity-based estimates, rush charges for urgent work and charges for additional design revisions, each shown separately.')}</p>
        </Container>
      </Section>
      <Container className="space-y-10 pb-20">
        {categories.map((c) => (
          <section key={c.id} aria-label={c.name}>
            <h2 className="font-display text-xl font-semibold tracking-[-0.02em]">{c.name}</h2>
            <ul className="mt-3 divide-y divide-[#f0ebe4] rounded-2xl border border-[#ebe5de] bg-white">
              {services.filter((s) => s.categoryId === c.id).map((s) => (
                <li key={s.id}><Link to={`/services/${c.id}/${s.id}`} className="flex items-center justify-between gap-4 px-5 py-3 text-sm transition hover:bg-[#fbfaf8]"><span className="font-semibold">{s.title}</span><span className="shrink-0 text-xs font-bold text-[#e42b52]">{formatPrice(s, lang)}</span></Link></li>
              ))}
            </ul>
          </section>
        ))}
        <div className="flex flex-wrap gap-3"><LinkButton variant="coral" href="/quote">{tr('Send an enquiry')}</LinkButton><LinkButton variant="outline" href="/services">{tr('Browse services')}</LinkButton></div>
      </Container>
    </>
  );
}


/** Shown only for services the owner marked fixed-price. */
function AddToCartButton({ serviceId }: { serviceId: string }) {
  const { tr } = useLang();
  const fixed = useFixedPriceIds();
  const { navigate } = useRouter();
  if (!fixed.has(serviceId)) return null;
  return (
    <>
      <button type="button" data-testid="add-to-cart" onClick={() => { addToCart(serviceId); navigate('/cart'); }} className="button-coral justify-center">{tr('Buy now')}</button>
    </>
  );
}
