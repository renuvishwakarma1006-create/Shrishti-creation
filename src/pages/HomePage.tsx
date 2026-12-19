import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { ArrowRight, ArrowUpRight, FileCheck2, Languages, MessageCircle, Palette, Printer, Sparkles, UserCheck, Wand2, Zap } from 'lucide-react';
import { Link } from '@/lib/router';
import { useCatalog } from '@/lib/store';
import { useServices, formatPrice } from '@/lib/services';
import { faqs } from '@/data/site';
import { Container, Eyebrow, LinkButton, Reveal, Section } from '@/components/ui';
import { whatsappLink } from '@/lib/whatsapp';
import { useLang } from '@/lib/i18n';
import { mockupDataUri } from '@/lib/mockups';
import { BUSINESS_TYPES } from '@/data/businesses';
import { ReviewsPanel } from '@/components/Reviews';
import { LaptopShowcase } from '@/components/LaptopShowcase';
import { QuickStartForm, openQuickStart } from '@/components/QuickStart';

const Scene3D = lazy(() => import('@/components/Scene3D'));
const SCENE_IMAGES = BUSINESS_TYPES.slice(0, 5).map((b) => mockupDataUri(`${b.id}:${b.graphics[0]?.title ?? b.name}`, { kind: b.graphics[0]?.kind ?? 'poster', palette: b.palette, title: b.graphics[0]?.title ?? b.name, width: 640, height: 880 }));

const SHOWCASES = [
  { categoryId: 'wedding-invitations', count: 8, eyebrow: 'Indian weddings & celebrations', title: 'Invitations for every tradition.', text: 'Hindu, Muslim, Christian and Sikh wedding cards, plus haldi, mehndi, reception, birthday and function invitations.' },
  { categoryId: 'social-media', count: 8, eyebrow: 'Social media & advertising', title: 'Posts and ads sized for every platform.', text: 'Instagram, YouTube, WhatsApp status and Facebook creatives that fit the screen.' },
  { categoryId: 'branding', count: 7, eyebrow: 'Business & branding', title: 'A look your customers remember.', text: 'Logo, identity, colour palette, typography and brand guideline documents.' },
  { categoryId: 'business-printing', count: 10, eyebrow: 'Printing & promotional', title: 'Print-ready, start to finish.', text: 'Visiting cards, letterheads, billbooks, brochures and flex banners prepared for the press.' },
];

const WHY = [
  { icon: UserCheck, title: 'A person reads every brief', text: 'No copy-and-paste designs. You speak to the proprietor, Manoj Vishwakarma, who designs and checks the work himself.' },
  { icon: FileCheck2, title: 'Proof before print', text: 'You approve a digital proof first. Nothing goes to the press until you say yes.' },
  { icon: Palette, title: 'Made for Indian occasions', text: 'Hindu, Muslim, Christian and Sikh weddings, haldi, mehndi, festivals and local shop offers, designed with the right motifs and wording.' },
  { icon: Printer, title: 'Design and print under one roof', text: 'The studio that designs your card also prepares it for the press, so colours and sizes come out as planned.' },
  { icon: Zap, title: 'Quotation first, no surprises', text: 'Tell us what you need and receive a written quotation before any work or payment.' },
  { icon: Languages, title: 'In your language, on your phone', text: 'Browse in English or Hindi, and talk to us on WhatsApp whenever it suits you.' },
];

const HERO_PILLS: [string, string][] = [['Wedding cards', 'wedding-invitations'], ['Business', 'business-printing'], ['Social posts', 'social-media'], ['Flex & banners', 'flex-advertising'], ['Video', 'video-presentation']];
const HERO_CARDS: [string, string, string, 'invite' | 'card' | 'banner' | 'social', string, string, string, number, number][] = [
  ['c1', '16', 'hindu-wedding-invitations', 'invite', 'ruby', 'hero wedding invitation', 'Wedding invitation', 520, 700],
  ['c2', '26', 'visiting-cards', 'card', 'navy', 'hero business card', 'Visiting card', 480, 320],
  ['c3', '34', 'flex-banners', 'banner', 'coral', 'hero banner', 'Shop banner', 640, 420],
  ['c4', '22', 'instagram-posts', 'social', 'plum', 'hero social post', 'Instagram post', 400, 400],
];

const RECOMMENDED = ['hindu-wedding-invitations', 'visiting-cards', 'instagram-posts', 'flex-banners', 'logo-design', 'menu-cards', 'diwali-designs', 'wedding-invitation-videos'];
const PALETTE_BY_CATEGORY: Record<string, string> = { 'wedding-invitations': 'ruby', 'festival-designs': 'coral', 'business-printing': 'navy', 'flex-advertising': 'teal', 'social-media': 'coral', branding: 'plum', 'video-presentation': 'plum' };

const STEPS = [
  { n: '01', title: 'Choose a service', text: 'Browse invitations, cards, posters, banners, logos and video designs.' },
  { n: '02', title: 'Share your brief', text: 'Tell us names, dates, colours and quantity, or send a design of your own.' },
  { n: '03', title: 'Review and approve', text: 'We design, you review the proof, and nothing is printed before you approve it.' },
  { n: '04', title: 'Print and deliver', text: 'Print-ready files, careful printing and local delivery from Shujalpur.' },
];

/** Scroll-in statement: each word fades and un-blurs in turn (static when motion is reduced). */
function WordReveal({ text }: { text: string }) {
  const ref = useRef<HTMLParagraphElement>(null);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const node = ref.current;
    if (!node || typeof IntersectionObserver === 'undefined') { setShown(true); return; }
    const io = new IntersectionObserver((entries) => { if (entries.some((e) => e.isIntersecting)) { setShown(true); io.disconnect(); } }, { rootMargin: '0px 0px -10% 0px' });
    io.observe(node);
    return () => io.disconnect();
  }, []);
  return (
    <p ref={ref} className={`word-reveal font-wide mx-auto max-w-4xl text-center text-[clamp(1.3rem,3.2vw,2.6rem)] leading-[1.35] text-[#1e2024] ${shown ? 'in' : ''}`} data-testid="word-reveal">
      {text.split(' ').map((w, i) => <span key={i} style={{ transitionDelay: `${i * 90}ms` }}>{w}&nbsp;</span>)}
    </p>
  );
}

/** Number that counts up the first time it scrolls into view (shows the final value at once when motion is reduced). */
function CountUp({ to }: { to: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [value, setValue] = useState(0);
  useEffect(() => {
    const node = ref.current;
    const still = typeof IntersectionObserver === 'undefined' || (typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    if (!node || still) { setValue(to); return; }
    let raf = 0;
    const io = new IntersectionObserver((entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      io.disconnect();
      const start = performance.now();
      const tick = (now: number) => { const k = Math.min(1, (now - start) / 1400); setValue(Math.round(to * (1 - Math.pow(1 - k, 3)))); if (k < 1) raf = requestAnimationFrame(tick); };
      raf = requestAnimationFrame(tick);
    });
    io.observe(node);
    return () => { io.disconnect(); cancelAnimationFrame(raf); };
  }, [to]);
  return <span ref={ref}>{value}</span>;
}

/** Category rows like the reference site: big title, tag chips, hairline dividers, and a picture that follows the pointer. */
function CategoryList({ categories, services }: { categories: { id: string; name: string; description: string }[]; services: { categoryId: string; title: string }[] }) {
  const [hover, setHover] = useState<{ id: string; x: number; y: number } | null>(null);
  const active = hover ? categories.find((c) => c.id === hover.id) : undefined;
  return (
    <div className="nv-list" data-testid="category-list" onMouseLeave={() => setHover(null)}>
      {categories.map((c) => (
        <div key={c.id} onMouseMove={(e) => setHover({ id: c.id, x: e.clientX, y: e.clientY })}>
        <Link to={`/services/${c.id}`} className="nv-row">
          <span className="nv-title font-display">{c.name}</span>
          <span className="flex flex-wrap gap-2" aria-hidden="true">
            {services.filter((x) => x.categoryId === c.id).slice(0, 3).map((x) => <span key={x.title} className="nv-chip">{x.title}</span>)}
          </span>
          <span className="nv-mark hidden md:block" aria-hidden="true" />
        </Link>
        </div>
      ))}
      <div className={`nv-float ${active ? 'on' : ''}`} style={{ left: hover?.x ?? 0, top: hover?.y ?? 0 }} aria-hidden="true">
        {active ? <img src={mockupDataUri(`${active.id}:float`, { palette: PALETTE_BY_CATEGORY[active.id] ?? 'coral', title: active.name, width: 480, height: 480 })} alt="" /> : null}
      </div>
    </div>
  );
}

export default function HomePage() {
  const { database } = useCatalog();
  const { t, tr, lang } = useLang();
  const { categories, services } = useServices();
  const settings = database.settings;
  const portfolio = database.portfolio.filter((p) => p.status === 'active').sort((a, b) => a.sortOrder - b.sortOrder).slice(0, 3);

  return (
    <>
      <Section className="pb-6 pt-6 sm:pt-8">
        <Container>
          <div className="landing-hero relative overflow-hidden rounded-[2rem] px-5 pb-8 pt-8 sm:px-10 sm:pt-10 lg:rounded-[2.5rem] lg:px-14" data-testid="landing-hero">
            <span className="spark" style={{ left: '30%', top: '2.5%', animationDelay: '0s' }} aria-hidden="true" />
            <span className="spark" style={{ right: '5%', top: '9%', animationDelay: '1.1s' }} aria-hidden="true" />
            <span className="spark" style={{ left: '44%', top: '10%', animationDelay: '2s', width: 14, height: 14 }} aria-hidden="true" />
            <div className="relative z-10 grid gap-6 text-xs sm:grid-cols-[1fr_auto_1fr] sm:items-start">
              <ul className="font-semibold leading-5 text-white" aria-hidden="true">
                <li>{tr('Design')}</li><li>{tr('Print')}</li><li>{tr('Deliver')}</li>
              </ul>
              <div className="flex flex-wrap gap-2 sm:max-w-sm sm:justify-center" data-testid="hero-pills">
                {HERO_PILLS.map(([label, categoryId], i) => <Link key={label} to={`/services/${categoryId}`} className={`pill ${i === 1 ? 'on' : ''}`}>{tr(label)}</Link>)}
              </div>
              <ul className="cycle hidden text-right text-xl font-semibold leading-7 sm:block lg:text-2xl" aria-hidden="true">
                {['Imagine', 'Design', 'Print', 'Deliver', 'Celebrate'].map((w, i) => <li key={w} style={{ animationDelay: `${i * 1.2}s` }}>{tr(w)}</li>)}
              </ul>
            </div>
            <div className="relative z-10 mt-6 grid items-center gap-8 lg:grid-cols-[1.05fr_0.95fr]">
              <div>
                <p className="blur-in text-[11px] font-bold uppercase tracking-[0.22em] text-[#ff7a93]">{t('home.eyebrow')}</p>
                <h1 className="blur-in font-wide mt-5 max-w-3xl text-[clamp(1.35rem,2.6vw,2.3rem)] leading-[1.3] text-white" style={{ animationDelay: '.15s' }}>
                  {t('home.title1')} {t('home.title2')} <span className="text-[#ff5c7c]">{t('home.title3')}</span>
                </h1>
                <p className="blur-in mt-5 text-sm font-semibold italic text-[#ffaf70]" style={{ animationDelay: '.3s' }}>{tr(settings.tagline)}</p>
                <p className="blur-in mt-4 max-w-xl text-base leading-7 text-[#c9c6c1]" style={{ animationDelay: '.4s' }}>{t('home.lead')}</p>
                <div className="blur-in mt-7 flex flex-col gap-3 sm:flex-row sm:flex-wrap" style={{ animationDelay: '.5s' }}>
                  <button type="button" onClick={() => openQuickStart()} className="button-coral justify-center"><Sparkles size={15} /> {t('cta.start')}</button>
                  <LinkButton variant="outline" href="/portfolio" className="justify-center !border-white/30 !text-white hover:!border-white hover:!text-white">{t('cta.work')} <ArrowRight size={15} /></LinkButton>
                  <LinkButton variant="outline" href={whatsappLink(settings, 'Hello Shrishti Creation Point, I would like to discuss a design project.')} external className="justify-center !border-white/30 !text-white hover:!border-white hover:!text-white"><MessageCircle size={15} /> {t('cta.whatsapp')}</LinkButton>
                </div>
              </div>
              <div className="hero-stage" data-scene>
                <div className="hero-stack" data-testid="hero-3d">
                  {HERO_CARDS.map(([cls, depth, serviceId, kind, palette, seed, title, w, h]) => {
                    const svc = services.find((x) => x.id === serviceId);
                    const href = svc ? `/services/${svc.categoryId}/${svc.id}` : '/services';
                    return (
                      <Link key={cls} to={href} className={`hero-card ${cls}`} data-depth={depth} aria-label={svc?.title ?? tr(title)}>
                        <img src={mockupDataUri(seed, { kind, palette, title, width: w, height: h })} alt="" />
                      </Link>
                    );
                  })}
                  <span className="hero-badge" data-depth="40">{tr('Design · Print · Create')}</span>
                </div>
              </div>
            </div>
            <p className="wordmark font-wide relative -mt-6 select-none text-center sm:-mt-10 lg:-mt-12" aria-hidden="true">
              {'SHRISHTI'.split('').map((ch, i) => <span key={i} className="wm-l" style={{ animationDelay: `${0.1 + i * 0.07}s` }}>{ch}</span>)}
            </p>
          </div>
        </Container>
      </Section>

      <Section className="overflow-hidden bg-[#121316] py-6" id="laptop"><Container><LaptopShowcase images={SCENE_IMAGES} /></Container></Section>

      <Section className="overflow-hidden py-8 lg:py-12" id="design-gallery"><Container>
        <div className="grid items-center gap-4 rounded-[2rem] border border-[#eadfd3] bg-white px-6 py-8 shadow-[0_30px_70px_-40px_rgba(30,32,36,.4)] lg:grid-cols-[0.8fr_1.2fr] lg:px-12" data-testid="home-gallery">
          <div>
            <Eyebrow>{tr('Design gallery')}</Eyebrow>
            <h2 className="font-display text-3xl font-semibold leading-[1.05] tracking-[-0.03em] sm:text-5xl">{tr('See a design you like?')}<br /><em className="font-serif font-normal text-[#e42b52]">{tr('Pick it.')}</em></h2>
            <p className="mt-4 max-w-md text-sm leading-7 text-[#686a70]">{tr('Browse designs from the studio, send an enquiry with the one you choose, or pass it on over WhatsApp.')}</p>
            <div className="mt-6"><LinkButton variant="coral" href="/designs">{tr('Open the gallery')} <ArrowRight size={16} /></LinkButton></div>
          </div>
          <div className="h-[260px] sm:h-[340px]"><Suspense fallback={null}><Scene3D images={SCENE_IMAGES} className="h-full w-full" /></Suspense></div>
        </div>
      </Container></Section>

      <Section className="py-8 lg:py-12" id="quick-start">
        <Container>
          <div className="grid gap-8 rounded-[2rem] border border-[#ebe5de] bg-white p-6 sm:p-9 lg:grid-cols-[0.85fr_1.15fr] lg:gap-12" data-testid="quick-start-card">
            <div className="flex flex-col justify-center">
              <Eyebrow>{tr('Quick start')}</Eyebrow>
              <h2 className="font-display text-3xl font-semibold leading-tight tracking-[-0.03em] sm:text-4xl">{tr('Start any job in one step.')}</h2>
              <p className="mt-4 max-w-md text-sm leading-7 text-[#686a70]">{tr('Pick what you need, tell us in a line or two, and send. No sign-up and no browsing through pages. We reply with a personal quotation before anything is printed or charged.')}</p>
            </div>
            <QuickStartForm />
          </div>
        </Container>
      </Section>

      <Section className="py-10 lg:py-14">
        <Container><WordReveal text={tr(settings.tagline)} /></Container>
      </Section>

      <Section className="py-12 lg:py-16" id="why-shrishti">
        <Container>
          <Eyebrow>{t('home.why.eyebrow')}</Eyebrow>
          <h2 className="max-w-3xl font-display text-3xl font-semibold leading-tight tracking-[-0.03em] sm:text-4xl">{t('home.why.title')}</h2>
          <p className="mt-4 max-w-3xl text-sm leading-7 text-[#686a70] sm:text-base">{t('home.why.text')}</p>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {WHY.map((w, i) => (
              <Reveal key={w.title} delay={i * 30}>
                <div className="card-3d h-full rounded-[1.25rem] border border-[#ebe5de] bg-white p-6">
                  <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#fff0e6] text-[#e42b52]"><w.icon size={20} /></span>
                  <h3 className="mt-4 font-display text-lg font-semibold tracking-[-0.02em]">{tr(w.title)}</h3>
                  <p className="mt-2 text-sm leading-6 text-[#777981]">{tr(w.text)}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </Container>
      </Section>

      <Section className="bg-[#f5f1eb] py-12 lg:py-16" id="recommended">
        <Container>
          <Eyebrow>{t('home.rec.eyebrow')}</Eyebrow>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <h2 className="max-w-2xl font-display text-3xl font-semibold leading-tight tracking-[-0.03em] sm:text-4xl">{t('home.rec.title')}</h2>
            <Link to="/services" className="text-xs font-bold text-[#e42b52]">{t('cta.viewAll')}</Link>
          </div>
          <div className="mt-8 grid grid-cols-2 gap-4 lg:grid-cols-4" data-testid="recommended">
            {RECOMMENDED.map((id) => services.find((x) => x.id === id)).filter((x): x is NonNullable<typeof x> => Boolean(x)).map((s) => (
              <Link key={s.id} to={`/services/${s.categoryId}/${s.id}`} className="card-3d group overflow-hidden rounded-[1.25rem] border border-[#ebe5de] bg-white">
                <img src={s.image || mockupDataUri(`${s.categoryId}:${s.title}`, { palette: PALETTE_BY_CATEGORY[s.categoryId] ?? 'coral', title: s.title, width: 520, height: 400 })} alt={s.title} loading="lazy" className="aspect-[1.3] w-full object-cover" />
                <span className="block p-4">
                  <span className="block font-display text-base font-semibold leading-snug tracking-[-0.02em]">{s.title}</span>
                  <span className="mt-1 block text-xs font-bold text-[#e42b52]">{formatPrice(s, lang)}</span>
                </span>
              </Link>
            ))}
          </div>
          <p className="mt-4 text-[11px] text-[#99999e]">{tr('Pictures are sample illustrations, not finished client work.')}</p>
        </Container>
      </Section>

      <Section className="py-12 lg:py-16" id="business-solutions">
        <Container>
          <Eyebrow>{t('home.biz.eyebrow')}</Eyebrow>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div><h2 className="max-w-2xl font-display text-3xl font-semibold leading-tight tracking-[-0.03em] sm:text-4xl">{t('home.biz.title')}</h2><p className="mt-3 max-w-xl text-sm leading-6 text-[#686a70]">{t('home.biz.text')}</p></div>
            <Link to="/business" className="text-xs font-bold text-[#e42b52]">{t('cta.viewAll')}</Link>
          </div>
          <ul className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {BUSINESS_TYPES.slice(0, 10).map((b) => (
              <li key={b.id}>
                <Link to={`/business/${b.id}`} className="card-3d flex h-full flex-col overflow-hidden rounded-2xl border border-[#ebe5de] bg-white">
                  <img src={mockupDataUri(b.name, { kind: b.graphics[0].kind, palette: b.palette, title: b.name, width: 360, height: 240 })} alt="" loading="lazy" className="aspect-[1.5] w-full object-cover" />
                  <span className="p-3 text-xs font-bold leading-snug">{lang === 'hi' ? b.hindi : b.name}</span>
                </Link>
              </li>
            ))}
          </ul>
        </Container>
      </Section>

      <Section className="relative py-12 lg:py-16">
        <Container>
          <Eyebrow>{tr('What we do')}</Eyebrow>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <h2 className="max-w-2xl font-display text-3xl font-semibold leading-tight tracking-[-0.03em] sm:text-4xl">{tr('Every kind of design and print job, in one studio.')}</h2>
            <Link to="/services" className="text-xs font-bold text-[#e42b52]">{tr('All services')}</Link>
          </div>
          <div className="mt-10"><CategoryList categories={categories} services={services} /></div>
        </Container>
      </Section>

      <Section className="py-10 lg:py-14">
        <Container><div data-testid="studio-numbers">
          {[[categories.length, tr('Categories'), tr('From wedding cards to flex banners, logos and video.'), '/services'], [services.length, tr('Design and print services'), tr('Each one starts with a written quotation you approve first.'), '/services'], [BUSINESS_TYPES.length, tr('Business types served'), tr('Ready-made graphic sets for shops, clinics, schools and more.'), '/business']].map(([n, label, text, href]) => (
            <Link key={String(label)} to={String(href)} className="nv-stat block">
              <p className="text-sm font-semibold text-[#3c3e43]">({label})</p>
              <p className="nv-num font-display"><CountUp to={Number(n)} /></p>
              <p className="max-w-xs text-xs leading-5 text-[#777981]">{text}</p>
            </Link>
          ))}
        </div></Container>
      </Section>

      {SHOWCASES.map((sc, idx) => {
        const cat = categories.find((c) => c.id === sc.categoryId);
        if (!cat) return null;
        const list = services.filter((x) => x.categoryId === cat.id).slice(0, sc.count);
        return (
          <Section key={sc.categoryId} className={`py-12 lg:py-16 ${idx % 2 ? 'bg-[#f5f1eb]' : ''}`}>
            <Container className="grid gap-8 lg:grid-cols-[0.9fr_1.1fr] lg:items-center">
              <div className={`relative overflow-hidden rounded-[1.75rem] p-8 text-white ${idx % 2 ? 'lg:order-2' : ''}`} style={{ background: `linear-gradient(135deg, ${cat.accent}, ${cat.accent}cc 60%, #ffaf70)`, minHeight: '14rem' }}>
                <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-white/70">{tr(sc.eyebrow)}</p>
                <h2 className="mt-3 font-display text-3xl font-semibold leading-tight tracking-[-0.03em]">{tr(sc.title)}</h2>
                <p className="mt-3 max-w-sm text-sm leading-6 text-white/80">{tr(sc.text)}</p>
              </div>
              <div>
                <ul className="flex flex-wrap gap-2">
                  {list.map((x) => <li key={x.id}><Link to={`/services/${cat.id}/${x.id}`} className="inline-block rounded-full border border-[#e4ddd4] bg-white px-4 py-2 text-xs font-bold text-[#3c3e43] transition hover:border-[#e42b52] hover:text-[#e42b52]">{x.title}</Link></li>)}
                </ul>
                <Link to={`/services/${cat.id}`} className="mt-5 inline-flex items-center gap-1 text-xs font-bold text-[#e42b52]">{lang === 'hi' ? tr('All {name} services', { name: cat.name }) : `All ${cat.name.toLowerCase()} services`} <ArrowUpRight size={13} /></Link>
              </div>
            </Container>
          </Section>
        );
      })}

      <Section className="bg-[#1e2024] py-14 text-white lg:py-20">
        <Container className="grid gap-10 lg:grid-cols-[1fr_1fr] lg:items-center">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#ffaf70]">{tr('Your own design')}</p>
            <h2 className="mt-3 font-display text-3xl font-semibold leading-tight tracking-[-0.03em] sm:text-4xl">{tr('Already have a design? Send it to us.')}</h2>
            <p className="mt-4 max-w-lg text-sm leading-7 text-white/65">
              {tr('Made something yourself? Paste its share link in an enquiry and we will check it, polish it and print it. Or just tell us your idea and we will design it for you.')}
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <LinkButton variant="coral" href="/quote?own=1">{tr('Send your design')}</LinkButton>
              <LinkButton variant="outline" href="/services" className="!border-white/30 !text-white">{tr('Choose a service')}</LinkButton>
            </div>
          </div>
          <ol className="grid gap-3 sm:grid-cols-2">
            {[[Palette, tr('Pick a service')], [Wand2, tr('Send your idea or link')], [Sparkles, tr('Approve the quotation')], [Printer, tr('We design and print')]].map(([Icon, label], i) => {
              const I = Icon as typeof Palette;
              return <li key={String(label)} className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.05] p-4 text-sm font-semibold"><span className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10"><I size={16} /></span><span><span className="block text-[10px] text-white/40">{tr('Step {n}', { n: i + 1 })}</span>{String(label)}</span></li>;
            })}
          </ol>
        </Container>
      </Section>

      <Section className="bg-[#f5f1eb] py-14 lg:py-20">
        <Container>
          <Eyebrow>{tr('How it works')}</Eyebrow>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((s) => (
              <div key={s.n} className="rounded-[1.25rem] bg-white p-6">
                <p className="font-display text-3xl font-semibold text-[#e42b52]/80">{s.n}</p>
                <h3 className="mt-3 font-display text-lg font-semibold">{tr(s.title)}</h3>
                <p className="mt-2 text-sm leading-6 text-[#777981]">{tr(s.text)}</p>
              </div>
            ))}
          </div>
        </Container>
      </Section>

      {portfolio.length ? (
        <Section className="py-14 lg:py-20">
          <Container>
            <div className="flex items-end justify-between gap-4">
              <div><Eyebrow>{tr('Our portfolio')}</Eyebrow><h2 className="font-display text-3xl font-semibold tracking-[-0.03em] sm:text-4xl">{tr('Work we are glad to show.')}</h2></div>
              <Link to="/portfolio" className="text-xs font-bold text-[#e42b52]">{tr('Full portfolio')}</Link>
            </div>
            <div className="mt-8 grid gap-5 sm:grid-cols-3">
              {portfolio.map((p) => (
                <Link key={p.id} to="/portfolio" className="block">
                  <figure className="overflow-hidden rounded-[1.25rem] bg-[#eee8df]">
                    <img src={p.image} alt={tr(p.title)} loading="lazy" className="aspect-[1.2] w-full object-cover" />
                    <figcaption className="p-4"><p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#99999e]">{tr(p.type)}</p><p className="mt-1 font-display text-base font-semibold">{tr(p.title)}</p></figcaption>
                  </figure>
                </Link>
              ))}
            </div>
            <p className="mt-4 text-[11px] text-[#99999e]">{tr('Images shown may be illustrative samples until the studio uploads its own finished work.')}</p>
          </Container>
        </Section>
      ) : null}

      <Section className="py-14 lg:py-20" id="reviews">
        <Container className="max-w-4xl">
          <Eyebrow>{t('home.reviews.title')}</Eyebrow>
          <ReviewsPanel target="studio" targetId="studio" label="Shrishti Creation Point" compact />
        </Container>
      </Section>

      <Section className="bg-[#f5f1eb] py-14 lg:py-20">
        <Container className="max-w-3xl">
          <Eyebrow>{tr('Questions')}</Eyebrow>
          <div className="divide-y divide-[#e4ddd4]">
            {faqs.slice(0, 5).map((f) => (
              <details key={f.question} className="group py-4">
                <summary className="cursor-pointer list-none font-display text-lg font-semibold tracking-[-0.01em]">{tr(f.question)}</summary>
                <p className="mt-2 text-sm leading-7 text-[#686a70]">{tr(f.answer)}</p>
              </details>
            ))}
          </div>
        </Container>
      </Section>

      <Section className="py-16">
        <Container className="text-center">
          <h2 className="font-display text-3xl font-semibold tracking-[-0.03em] sm:text-4xl">{tr('Ready to start your design?')}</h2>
          <div className="mt-6 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <button type="button" onClick={() => openQuickStart()} className="button-coral">{t('cta.start')}</button>
            <LinkButton variant="outline" href="/quote">{t('cta.enquiry')}</LinkButton>
            <LinkButton variant="outline" href={whatsappLink(settings, 'Hello Shrishti Creation Point, I would like to start a design project.')} external>{tr('Chat on WhatsApp')}</LinkButton>
          </div>
        </Container>
      </Section>
    </>
  );
}
