import { ArrowRight, ArrowUpRight, MessageCircle, Palette, Printer, Sparkles, Wand2 } from 'lucide-react';
import { Link } from '@/lib/router';
import { useCatalog } from '@/lib/store';
import { useServices, formatPrice } from '@/lib/services';
import { faqs } from '@/data/site';
import { Container, Eyebrow, LinkButton, Reveal, Section } from '@/components/ui';
import { whatsappLink } from '@/lib/whatsapp';

const SHOWCASES = [
  { categoryId: 'wedding-invitations', count: 8, eyebrow: 'Indian weddings & celebrations', title: 'Invitations for every tradition.', text: 'Hindu, Muslim, Christian and Sikh wedding cards, plus haldi, mehndi, reception, birthday and function invitations.' },
  { categoryId: 'social-media', count: 8, eyebrow: 'Social media & advertising', title: 'Posts and ads sized for every platform.', text: 'Instagram, YouTube, WhatsApp status and Facebook creatives that fit the screen.' },
  { categoryId: 'branding', count: 7, eyebrow: 'Business & branding', title: 'A look your customers remember.', text: 'Logo, identity, colour palette, typography and brand guideline documents.' },
  { categoryId: 'business-printing', count: 10, eyebrow: 'Printing & promotional', title: 'Print-ready, start to finish.', text: 'Visiting cards, letterheads, billbooks, brochures and flex banners prepared for the press.' },
];

const STEPS = [
  { n: '01', title: 'Choose a service', text: 'Browse invitations, cards, posters, banners, logos and video designs.' },
  { n: '02', title: 'Share your brief', text: 'Tell us names, dates, colours and quantity, or send a design you made in Canva.' },
  { n: '03', title: 'Review and approve', text: 'We design, you review the proof, and nothing is printed before you approve it.' },
  { n: '04', title: 'Print and deliver', text: 'Print-ready files, careful printing and local delivery from Shujalpur.' },
];

export default function HomePage() {
  const { database } = useCatalog();
  const { categories, services } = useServices();
  const settings = database.settings;
  const portfolio = database.portfolio.filter((p) => p.status === 'active').sort((a, b) => a.sortOrder - b.sortOrder).slice(0, 3);
  const FEATURED = ['hindu-wedding-invitations', 'visiting-cards', 'instagram-posts', 'flex-banners', 'logo-design', 'diwali-designs'];
  const featured = FEATURED.map((id) => services.find((x) => x.id === id)).filter((x): x is NonNullable<typeof x> => Boolean(x));

  return (
    <>
      <Section className="pb-10 pt-6 sm:pt-8 lg:pb-14">
        <Container>
          <div className="relative overflow-hidden rounded-[2rem] bg-gradient-to-b from-[#ebe5de] via-[#f5f1eb] to-[#fbfaf8] px-6 py-12 sm:px-10 sm:py-16 lg:rounded-[2.5rem] lg:px-16 lg:py-20">
            <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#e42b52]">Creative design and printing · Shujalpur</p>
            <h1 className="mt-6 max-w-4xl font-display text-[clamp(2.7rem,5.8vw,5.2rem)] font-semibold leading-[0.98] tracking-[-0.04em] text-[#1e2024]">
              Designs for the celebrations<br />and the businesses <span className="text-[#e42b52]">that matter.</span>
            </h1>
            <p className="mt-6 max-w-xl text-base leading-7 text-[#4f5157] sm:text-lg">
              Indian wedding and festival designs, business printing, flex advertising, social media, branding and video, designed around your brief and printed with care.
            </p>
            <div className="mt-9 flex flex-col gap-3 sm:flex-row">
              <LinkButton variant="coral" href="/services" className="justify-center"><Sparkles size={15} /> Start Your Design</LinkButton>
              <LinkButton variant="dark" href="/portfolio" className="justify-center">See our work <ArrowRight size={15} /></LinkButton>
              <LinkButton variant="outline" href={whatsappLink(settings, 'Hello Shrishti Creation Point, I would like to discuss a design project.')} external className="justify-center"><MessageCircle size={15} /> WhatsApp us</LinkButton>
            </div>
          </div>
        </Container>
      </Section>

      <Section className="py-12 lg:py-16">
        <Container>
          <Eyebrow>What we do</Eyebrow>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <h2 className="max-w-2xl font-display text-3xl font-semibold leading-tight tracking-[-0.03em] sm:text-4xl">Every kind of design and print job, in one studio.</h2>
            <Link to="/services" className="text-xs font-bold text-[#e42b52]">All services</Link>
          </div>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {categories.map((c, i) => (
              <Reveal key={c.id} delay={i * 30}>
                <Link to={`/services/${c.id}`} className="group relative flex h-full flex-col justify-between overflow-hidden rounded-[1.25rem] border border-[#ebe5de] bg-white p-6 transition hover:-translate-y-1 hover:shadow-[0_18px_40px_rgba(42,31,24,0.08)]">
                  <span className="absolute inset-x-0 top-0 h-1" style={{ background: c.accent }} />
                  <div>
                    <h3 className="font-display text-lg font-semibold leading-tight tracking-[-0.02em]">{c.name}</h3>
                    <p className="mt-2 text-sm leading-6 text-[#777981]">{c.description}</p>
                  </div>
                  <span className="mt-5 inline-flex items-center gap-1 text-xs font-bold text-[#e42b52]">View services <ArrowUpRight size={13} /></span>
                </Link>
              </Reveal>
            ))}
          </div>
        </Container>
      </Section>

      {SHOWCASES.map((sc, idx) => {
        const cat = categories.find((c) => c.id === sc.categoryId);
        if (!cat) return null;
        const list = services.filter((x) => x.categoryId === cat.id).slice(0, sc.count);
        return (
          <Section key={sc.categoryId} className={`py-12 lg:py-16 ${idx % 2 ? 'bg-[#f5f1eb]' : ''}`}>
            <Container className="grid gap-8 lg:grid-cols-[0.9fr_1.1fr] lg:items-center">
              <div className={`relative overflow-hidden rounded-[1.75rem] p-8 text-white ${idx % 2 ? 'lg:order-2' : ''}`} style={{ background: `linear-gradient(135deg, ${cat.accent}, ${cat.accent}cc 60%, #ffaf70)`, minHeight: '14rem' }}>
                <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-white/70">{sc.eyebrow}</p>
                <h2 className="mt-3 font-display text-3xl font-semibold leading-tight tracking-[-0.03em]">{sc.title}</h2>
                <p className="mt-3 max-w-sm text-sm leading-6 text-white/80">{sc.text}</p>
              </div>
              <div>
                <ul className="flex flex-wrap gap-2">
                  {list.map((x) => <li key={x.id}><Link to={`/services/${cat.id}/${x.id}`} className="inline-block rounded-full border border-[#e4ddd4] bg-white px-4 py-2 text-xs font-bold text-[#3c3e43] transition hover:border-[#e42b52] hover:text-[#e42b52]">{x.title}</Link></li>)}
                </ul>
                <Link to={`/services/${cat.id}`} className="mt-5 inline-flex items-center gap-1 text-xs font-bold text-[#e42b52]">All {cat.name.toLowerCase()} services <ArrowUpRight size={13} /></Link>
              </div>
            </Container>
          </Section>
        );
      })}

      <Section className="bg-[#1e2024] py-14 text-white lg:py-20">
        <Container className="grid gap-10 lg:grid-cols-[1fr_1fr] lg:items-center">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#ffaf70]">Canva-powered</p>
            <h2 className="mt-3 font-display text-3xl font-semibold leading-tight tracking-[-0.03em] sm:text-4xl">Like to design it yourself? Do it in Canva.</h2>
            <p className="mt-4 max-w-lg text-sm leading-7 text-white/65">
              Connect your Canva account from your Shrishti dashboard, start a design sized for the service you picked, finish it in Canva, then send us the link for printing or polishing. Editing happens in Canva itself.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <LinkButton variant="coral" href="/account">Open dashboard</LinkButton>
              <LinkButton variant="outline" href="/services" className="!border-white/30 !text-white">Choose a service</LinkButton>
            </div>
          </div>
          <ol className="grid gap-3 sm:grid-cols-2">
            {[[Palette, 'Pick a service'], [Wand2, 'Connect Canva'], [Sparkles, 'Design in Canva'], [Printer, 'Send us the link']].map(([Icon, label], i) => {
              const I = Icon as typeof Palette;
              return <li key={String(label)} className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.05] p-4 text-sm font-semibold"><span className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10"><I size={16} /></span><span><span className="block text-[10px] text-white/40">Step {i + 1}</span>{String(label)}</span></li>;
            })}
          </ol>
        </Container>
      </Section>

      <Section className="py-14 lg:py-20">
        <Container>
          <Eyebrow>Popular services</Eyebrow>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {featured.map((s) => (
              <Link key={s.id} to={`/services/${s.categoryId}/${s.id}`} className="group rounded-[1.25rem] border border-[#ebe5de] bg-white p-6 transition hover:border-[#e42b52]/40">
                <h3 className="font-display text-lg font-semibold tracking-[-0.02em]">{s.title}</h3>
                <p className="mt-2 line-clamp-2 text-sm leading-6 text-[#777981]">{s.description}</p>
                <p className="mt-4 text-xs font-bold text-[#e42b52]">{formatPrice(s)}</p>
              </Link>
            ))}
          </div>
        </Container>
      </Section>

      <Section className="bg-[#f5f1eb] py-14 lg:py-20">
        <Container>
          <Eyebrow>How it works</Eyebrow>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((s) => (
              <div key={s.n} className="rounded-[1.25rem] bg-white p-6">
                <p className="font-display text-3xl font-semibold text-[#e42b52]/80">{s.n}</p>
                <h3 className="mt-3 font-display text-lg font-semibold">{s.title}</h3>
                <p className="mt-2 text-sm leading-6 text-[#777981]">{s.text}</p>
              </div>
            ))}
          </div>
        </Container>
      </Section>

      {portfolio.length ? (
        <Section className="py-14 lg:py-20">
          <Container>
            <div className="flex items-end justify-between gap-4">
              <div><Eyebrow>Our portfolio</Eyebrow><h2 className="font-display text-3xl font-semibold tracking-[-0.03em] sm:text-4xl">Work we are glad to show.</h2></div>
              <Link to="/portfolio" className="text-xs font-bold text-[#e42b52]">Full portfolio</Link>
            </div>
            <div className="mt-8 grid gap-5 sm:grid-cols-3">
              {portfolio.map((p) => (
                <figure key={p.id} className="overflow-hidden rounded-[1.25rem] bg-[#eee8df]">
                  <img src={p.image} alt={p.title} loading="lazy" className="aspect-[1.2] w-full object-cover" />
                  <figcaption className="p-4"><p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#99999e]">{p.type}</p><p className="mt-1 font-display text-base font-semibold">{p.title}</p></figcaption>
                </figure>
              ))}
            </div>
            <p className="mt-4 text-[11px] text-[#99999e]">Images shown may be illustrative samples until the studio uploads its own finished work.</p>
          </Container>
        </Section>
      ) : null}

      <Section className="bg-[#f5f1eb] py-14 lg:py-20">
        <Container className="max-w-3xl">
          <Eyebrow>Questions</Eyebrow>
          <div className="divide-y divide-[#e4ddd4]">
            {faqs.slice(0, 5).map((f) => (
              <details key={f.question} className="group py-4">
                <summary className="cursor-pointer list-none font-display text-lg font-semibold tracking-[-0.01em]">{f.question}</summary>
                <p className="mt-2 text-sm leading-7 text-[#686a70]">{f.answer}</p>
              </details>
            ))}
          </div>
        </Container>
      </Section>

      <Section className="py-16">
        <Container className="text-center">
          <h2 className="font-display text-3xl font-semibold tracking-[-0.03em] sm:text-4xl">Ready to start your design?</h2>
          <div className="mt-6 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <LinkButton variant="coral" href="/services">Start Your Design</LinkButton>
            <LinkButton variant="outline" href="/quote">Send an enquiry</LinkButton>
            <LinkButton variant="outline" href={whatsappLink(settings, 'Hello Shrishti Creation Point, I would like to start a design project.')} external>Chat on WhatsApp</LinkButton>
          </div>
        </Container>
      </Section>
    </>
  );
}
