import { useMemo, useRef, useState, type FormEvent } from 'react';
import { ArrowRight, ArrowUpRight, Check, MessageCircle, Sparkles } from 'lucide-react';
import { Link, useRouter } from '@/lib/router';
import { randomId, useCatalog } from '@/lib/store';
import { formatPrice, useServices } from '@/lib/services';
import { useAuth } from '@/lib/auth';
import { whatsappLink } from '@/lib/whatsapp';
import type { Service, ServiceCategory } from '@/data/services';
import type { Enquiry } from '@/lib/types';
import { Badge, Breadcrumbs, Container, EmptyState, Eyebrow, Field, LinkButton, Section, Select, StateMessage, TextArea, TextInput } from '@/components/ui';

/** Public service catalogue: categories, category pages, service detail, and the quote / order request form. */

function ServiceTile({ service, category }: { service: Service; category?: ServiceCategory }) {
  const accent = category?.accent ?? '#1e2024';
  return (
    <Link to={`/services/${service.categoryId}/${service.id}`} className="group block overflow-hidden rounded-[1.25rem] border border-[#ebe5de] bg-white transition hover:-translate-y-1 hover:shadow-[0_18px_40px_rgba(42,31,24,0.08)]">
      <div className="relative aspect-[1.6] overflow-hidden" style={{ background: `linear-gradient(135deg, ${accent}, ${accent}cc 55%, #ffaf70)` }}>
        {service.image ? <img src={service.image} alt={service.title} loading="lazy" className="absolute inset-0 h-full w-full object-cover" /> : (
          <span className="absolute bottom-3 left-4 font-display text-4xl font-semibold tracking-[-0.04em] text-white/25">{service.title.slice(0, 1)}</span>
        )}
      </div>
      <div className="p-5">
        <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#99999e]">{category?.name}</p>
        <h3 className="mt-2 font-display text-lg font-semibold leading-tight tracking-[-0.02em]">{service.title}</h3>
        <p className="mt-2 line-clamp-2 text-sm leading-6 text-[#777981]">{service.description}</p>
        <p className="mt-4 flex items-center justify-between text-xs font-bold text-[#e42b52]">{formatPrice(service)} <ArrowUpRight size={14} /></p>
      </div>
    </Link>
  );
}

export function ServicesPage() {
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
          <Eyebrow>Our services</Eyebrow>
          <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
            <h1 className="max-w-3xl font-display text-4xl font-semibold leading-[0.98] tracking-[-0.03em] sm:text-5xl lg:text-6xl">
              Design and print,<br /><em className="font-serif font-normal text-[#e42b52]">made to your brief.</em>
            </h1>
            <p className="max-w-sm text-sm leading-6 text-[#686a70]">Pick a service, tell us what you need, and receive a personal quotation. Prices are set by the studio, never guessed online.</p>
          </div>
          <input aria-label="Search services" value={term} onChange={(e) => setTerm(e.target.value)} placeholder="Search services, e.g. wedding, logo, banner" className="mt-8 w-full max-w-md rounded-full border border-[#e4ddd4] bg-white px-5 py-3 text-sm outline-none focus:border-[#e42b52]" />
        </Container>
      </Section>
      {term ? (
        <Container className="pb-20">
          {visible.length === 0 ? <EmptyState title="No service matches that search." text="Try another word or send us your brief." action={<LinkButton variant="coral" href="/quote">Request a quote</LinkButton>} /> : (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{visible.map((s) => <ServiceTile key={s.id} service={s} category={categories.find((c) => c.id === s.categoryId)} />)}</div>
          )}
        </Container>
      ) : (
        <Container className="space-y-14 pb-20">
          {categories.map((category) => {
            const list = services.filter((s) => s.categoryId === category.id);
            if (!list.length) return null;
            return (
              <section key={category.id} aria-labelledby={`cat-${category.id}`}>
                <div className="mb-5 flex items-end justify-between gap-4 border-b border-[#ebe5de] pb-4">
                  <div>
                    <h2 id={`cat-${category.id}`} className="font-display text-2xl font-semibold tracking-[-0.02em]">{category.name}</h2>
                    <p className="mt-1 text-sm text-[#777981]">{category.description}</p>
                  </div>
                  <Link to={`/services/${category.id}`} className="shrink-0 text-xs font-bold text-[#e42b52]">View all</Link>
                </div>
                <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{list.map((s) => <ServiceTile key={s.id} service={s} category={category} />)}</div>
              </section>
            );
          })}
          <p className="text-[11px] text-[#99999e]">{source === 'builtin' ? 'Showing the studio’s standard service list. Prices are not published online; request a quote.' : ''}</p>
        </Container>
      )}
    </>
  );
}

export function ServiceCategoryPage({ categoryId }: { categoryId: string }) {
  const { categories, services } = useServices();
  const category = categories.find((c) => c.id === categoryId);
  if (!category) return <Container className="py-24 text-center"><EmptyState title="That category was not found." text="Browse all services instead." action={<LinkButton variant="coral" href="/services">All services</LinkButton>} /></Container>;
  const list = services.filter((s) => s.categoryId === category.id);
  return (
    <>
      <Section className="pb-6 pt-10">
        <Container>
          <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'Services', to: '/services' }, { label: category.name }]} />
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
  const { categories, services } = useServices();
  const { database } = useCatalog();
  const service = services.find((s) => s.id === serviceId && s.categoryId === categoryId);
  const category = categories.find((c) => c.id === categoryId);
  if (!service || !category) return <Container className="py-24 text-center"><EmptyState title="That service was not found." text="Browse all services instead." action={<LinkButton variant="coral" href="/services">All services</LinkButton>} /></Container>;
  const related = services.filter((s) => s.categoryId === categoryId && s.id !== service.id);
  return (
    <>
      <Section className="pb-10 pt-10">
        <Container>
          <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'Services', to: '/services' }, { label: category.name, to: `/services/${category.id}` }, { label: service.title }]} />
          <div className="mt-8 grid gap-10 lg:grid-cols-[1fr_1fr]">
            <div className="relative aspect-[1.3] overflow-hidden rounded-[1.75rem]" style={{ background: `linear-gradient(135deg, ${category.accent}, ${category.accent}cc 55%, #ffaf70)` }}>
              {service.image ? <img src={service.image} alt={service.title} className="absolute inset-0 h-full w-full object-cover" /> : <span className="absolute bottom-5 left-6 font-display text-8xl font-semibold tracking-[-0.05em] text-white/25">{service.title.slice(0, 1)}</span>}
            </div>
            <div>
              <Badge tone="coral">{category.name}</Badge>
              <h1 className="mt-4 font-display text-4xl font-semibold leading-[1] tracking-[-0.03em] sm:text-5xl">{service.title}</h1>
              <p className="mt-5 text-base leading-7 text-[#686a70]">{service.description}</p>
              <p className="mt-6 font-display text-2xl font-semibold">{formatPrice(service)}</p>
              <p className="mt-1 text-xs text-[#99999e]">Final price depends on size, quantity, paper and revisions. You approve a quotation before work starts.</p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
                <LinkButton variant="coral" href={`/quote?service=${service.id}`} className="justify-center"><Sparkles size={15} /> Request this service</LinkButton>
                {service.canva ? <LinkButton variant="dark" href={`/account?canva=${service.id}`} className="justify-center">Design it in Canva <ArrowRight size={15} /></LinkButton> : null}
                <LinkButton variant="outline" href={whatsappLink(database.settings, `Hello ${database.settings.studioName}, I am interested in: ${service.title}`)} external className="justify-center"><MessageCircle size={15} /> WhatsApp</LinkButton>
              </div>
              {service.canva ? (
                <div className="mt-6 rounded-2xl border border-[#ebe5de] p-5 text-sm leading-6 text-[#686a70]">
                  <p className="detail-label">Prefer to design it yourself?</p>
                  <p className="mt-2">Connect your Canva account, open a new design sized for this service in Canva, finish it there, then come back and send us the link or file for printing or polishing. Editing happens in Canva, not on this website.</p>
                </div>
              ) : null}
            </div>
          </div>
        </Container>
      </Section>
      {related.length ? (
        <Container className="pb-20">
          <h2 className="mb-5 font-display text-2xl font-semibold tracking-[-0.02em]">More in {category.name}</h2>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{related.map((s) => <ServiceTile key={s.id} service={s} category={category} />)}</div>
        </Container>
      ) : null}
    </>
  );
}

/** Design-free enquiry: a customer asks for a quote (optionally with a Canva or file link). Sent through the live `submit-enquiry` function. */
export function QuotePage() {
  const { categories, services } = useServices();
  const { database, submitEnquiry } = useCatalog();
  const account = useAuth();
  const { query: params } = useRouter();
  const productParam = params.get('product');
  const initial = params.get('service') ?? services[0]?.id ?? '';
  const [serviceId, setServiceId] = useState(initial);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [quantity, setQuantity] = useState('');
  const [link, setLink] = useState(() => (params.get('link') ?? '').startsWith('https://') ? params.get('link') ?? '' : '');
  const [notes, setNotes] = useState('');
  const [website, setWebsite] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const busyRef = useRef(false);
  const service = services.find((s) => s.id === serviceId);
  const product = productParam ? database.products.find((p) => p.id === productParam) : undefined;
  const subject = product?.name ?? service?.title ?? 'Custom design';
  const shownName = name || account.displayName;
  const shownPhone = phone || account.phone;

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (busyRef.current) return;
    setError('');
    if (link && !/^https:\/\/\S+$/i.test(link.trim())) return setError('The design link must start with https:// (for example a Canva share link).');
    if (!notes.trim() && !link.trim()) return setError('Please tell us a little about what you need, or add a design link.');
    busyRef.current = true; setBusy(true);
    const enquiry: Enquiry = {
      id: randomId(), createdAt: new Date().toISOString(), projectId: null, shareToken: null,
      customerName: shownName.trim(), customerPhone: shownPhone.trim(), productId: product?.id ?? service?.id ?? 'custom',
      productName: subject, templateName: link ? 'Customer design link' : 'Quote request', quantity: quantity.trim(),
      printOptions: [], notes: notes.trim(), previewUrl: link.trim(), channel: 'whatsapp', status: 'new',
    };
    try { await submitEnquiry(enquiry, website); setDone(true); }
    catch (e) { setError(e instanceof Error ? e.message : 'We could not send your request. Please try again.'); }
    finally { busyRef.current = false; setBusy(false); }
  };

  if (done) {
    return (
      <Container className="py-20 text-center">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#e8f7ee] text-[#1c8a4a]"><Check size={26} /></span>
        <h1 className="mt-6 font-display text-4xl font-semibold tracking-[-0.03em]">Request received.</h1>
        <p className="mx-auto mt-4 max-w-md text-sm leading-6 text-[#686a70]">The studio will review it and send you a personal quotation. You can also message us directly on WhatsApp.</p>
        <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <LinkButton variant="whatsapp" href={whatsappLink(database.settings, `Hello ${database.settings.studioName}, I just sent a quote request for: ${subject}`)} external><MessageCircle size={16} /> Continue on WhatsApp</LinkButton>
          <LinkButton variant="outline" href="/services">Back to services</LinkButton>
        </div>
      </Container>
    );
  }
  return (
    <Section className="pt-12 sm:pt-16">
      <Container className="grid gap-12 lg:grid-cols-[0.9fr_1.1fr]">
        <div>
          <Eyebrow>Pricing / Request a quote</Eyebrow>
          <h1 className="font-display text-4xl font-semibold leading-[1] tracking-[-0.03em] sm:text-5xl">Tell us what you need.<br /><em className="font-serif font-normal text-[#e42b52]">We will quote for it.</em></h1>
          <p className="mt-5 max-w-md text-base leading-7 text-[#686a70]">There is no online checkout and no fixed online price. We review your brief, then send a personal quotation.</p>
          <ul className="mt-6 space-y-2 text-sm text-[#686a70]">
            <li className="flex gap-2"><Check size={15} className="mt-1 shrink-0 text-[#e42b52]" /> Have a Canva design? Paste its share link below.</li>
            <li className="flex gap-2"><Check size={15} className="mt-1 shrink-0 text-[#e42b52]" /> Want us to design it? Just describe your idea.</li>
            <li className="flex gap-2"><Check size={15} className="mt-1 shrink-0 text-[#e42b52]" /> Nothing is sent to WhatsApp automatically.</li>
          </ul>
        </div>
        <form onSubmit={onSubmit} className="space-y-5 rounded-[1.75rem] border border-[#ebe5de] bg-white p-6 sm:p-8" aria-label="Request a quote">
          <Field label="Service">
            <Select value={product ? '' : serviceId} onChange={(e) => setServiceId(e.target.value)} disabled={Boolean(product)}>
              {product ? <option value="">{product.name}</option> : null}
              {categories.map((c) => (
                <optgroup key={c.id} label={c.name}>{services.filter((s) => s.categoryId === c.id).map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}</optgroup>
              ))}
            </Select>
          </Field>
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Your name"><TextInput value={shownName} onChange={(e) => setName(e.target.value)} autoComplete="name" maxLength={80} /></Field>
            <Field label="Phone (optional)"><TextInput value={shownPhone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" autoComplete="tel" placeholder="10 to 15 digits" /></Field>
          </div>
          <Field label="Quantity or size (optional)"><TextInput value={quantity} onChange={(e) => setQuantity(e.target.value)} maxLength={100} placeholder="e.g. 500 cards, A4, 6 x 3 ft" /></Field>
          <Field label="Design link (optional)" hint="A Canva share link or a Drive link to your design, https only."><TextInput value={link} onChange={(e) => setLink(e.target.value)} inputMode="url" placeholder="https://www.canva.com/design/..." /></Field>
          <Field label="Your brief"><TextArea rows={5} value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={2000} placeholder="Names, dates, colours, language, deadline, anything we should know." /></Field>
          <input type="text" tabIndex={-1} autoComplete="off" aria-hidden="true" value={website} onChange={(e) => setWebsite(e.target.value)} className="absolute -left-[9999px] h-0 w-0 opacity-0" name="website" />
          {error ? <StateMessage tone="error">{error}</StateMessage> : null}
          <button type="submit" className="button-coral w-full justify-center" disabled={busy}>{busy ? 'Sending…' : 'Send request'}</button>
        </form>
      </Container>
    </Section>
  );
}
