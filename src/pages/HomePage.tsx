import { useRef, type PointerEvent } from 'react';
import { ArrowRight, ArrowUpRight, Camera, CheckCircle2, Frame, Megaphone, MessageCircle, Palette, PenTool, Quote, Printer, Shirt, Sparkles } from 'lucide-react';
import { Link, useRouter } from '@/lib/router';
import { activeCategories, activeProducts, activeTemplates, featuredProducts, useCatalog } from '@/lib/store';
import { faqs, howItWorks, whyChooseUs } from '@/data/site';
import { Button, Container, Eyebrow, LinkButton, Reveal, Section } from '@/components/ui';
import { CategoryCard, TemplateCard } from '@/components/cards';
import { whatsappLink } from '@/lib/whatsapp';
import { mockupDataUri } from '@/lib/mockups';

const heroPhone = mockupDataUri('digital invitation', { kind: 'digital-invite', palette: 'gold' });
const heroBox = mockupDataUri('packaging box', { kind: 'box', palette: 'emerald' });
const heroMain = mockupDataUri('wedding invitation', { kind: 'invite', palette: 'coral' });
const heroCard = mockupDataUri('business card', { kind: 'card', palette: 'navy' });
const heroPoster = mockupDataUri('offer poster', { kind: 'poster', palette: 'gold' });

/** Core studio offerings shown in the homepage services section. */
const services = [
  { icon: Palette, title: 'Graphic design', text: 'Logos, posters, invitations and social creatives designed around your brief — never a copy-paste template.' },
  { icon: Printer, title: 'Offset & digital printing', text: 'Colour-accurate printing for small runs and bulk orders, delivered print-ready and on time.' },
  { icon: Megaphone, title: 'Branding & promotion', text: 'Visiting cards, letterheads, standees and campaign material that carry one clear identity.' },
  { icon: Camera, title: 'Photo editing & retouch', text: 'Clean-ups, colour correction and cut-outs so every photo looks its best in print.' },
  { icon: Frame, title: 'Large format & signage', text: 'Flex boards, banners, hoardings and shop boards built to be read from a distance.' },
  { icon: Shirt, title: 'Custom merchandise', text: 'T-shirts, mugs, caps and gifting items printed with your design or celebration theme.' },
];

/** Layered 3D product stage; layers float at different depths and follow the pointer. */
function Hero3D() {
  const sceneRef = useRef<HTMLDivElement>(null);
  const move = (event: PointerEvent<HTMLDivElement>) => {
    const node = sceneRef.current;
    if (!node) return;
    const box = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - box.left) / box.width - 0.5;
    const y = (event.clientY - box.top) / box.height - 0.5;
    node.style.transform = `rotateY(${x * 16}deg) rotateX(${-y * 12}deg)`;
  };
  const reset = () => { if (sceneRef.current) sceneRef.current.style.transform = ''; };
  return (
    <div className="stage-3d relative mx-auto aspect-square w-full max-w-[600px] animate-fade-up [animation-delay:120ms]" onPointerMove={move} onPointerLeave={reset}>
      <div className="glow-coral absolute -inset-10" />
      <div ref={sceneRef} className="scene absolute inset-0">
        <div className="absolute inset-[6%] rounded-[2.5rem] bg-gradient-to-br from-[#ffd9bd] via-[#ffaf70]/70 to-[#e42b52]/80" style={{ transform: 'translateZ(-80px) rotate(-4deg)' }} />
        <div className="layer-3d float-a" style={{ left: '2%', top: '10%', width: '70%', aspectRatio: '4/3', transform: 'translateZ(70px)' }}>
          <img src={heroMain} alt="Wedding invitation suite designed by Shrishti Creation Point" />
        </div>
        <div className="layer-3d float-b" style={{ right: '-2%', top: '2%', width: '42%', aspectRatio: '4/3', transform: 'translateZ(140px)' }}>
          <img src={heroPoster} alt="Poster design" />
        </div>
        <div className="layer-3d float-b" style={{ left: '-3%', bottom: '8%', width: '44%', aspectRatio: '4/3', transform: 'translateZ(170px)' }}>
          <img src={heroCard} alt="Business card design" />
        </div>
        <div className="layer-3d float-a" style={{ right: '4%', top: '38%', width: '46%', aspectRatio: '4/3', transform: 'translateZ(110px)' }}>
          <img src={heroPhone} alt="Digital invitation design" />
        </div>
        <div className="layer-3d float-b" style={{ right: '14%', bottom: '2%', width: '36%', aspectRatio: '4/3', transform: 'translateZ(190px)' }}>
          <img src={heroBox} alt="Packaging design" />
        </div>
        <div className="absolute bottom-[26%] left-[34%] flex items-center gap-3 rounded-2xl bg-white px-4 py-3 shadow-[0_18px_44px_rgba(42,31,24,0.18)]" style={{ transform: 'translateZ(210px)' }}>
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#fff1e6] text-[#e42b52]"><PenTool size={17} /></div>
          <div>
            <p className="text-xs font-bold">Ideas welcome</p>
            <p className="mt-0.5 text-[10px] text-[#777981]">Big or beautifully simple</p>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function HomePage() {
  const { database } = useCatalog();
  const { navigate } = useRouter();
  const settings = database.settings;
  const categories = activeCategories(database);
  const featured = featuredProducts(database).slice(0, 8);
  const templates = activeTemplates(database).slice(0, 3);
  const totalProducts = activeProducts(database).length;

  return (
    <>
      <Section className="pb-16 pt-8 sm:pt-12 lg:pb-24 lg:pt-14">
        <Container>
          <div className="grid items-center gap-10 lg:grid-cols-[1fr_1fr] lg:gap-20">
            <div className="animate-fade-up">
              <Eyebrow>Design studio · Shujalpur</Eyebrow>
              <h1 className="max-w-3xl font-display text-[clamp(2.6rem,5.2vw,5rem)] font-semibold leading-[1.02] tracking-[-0.03em] text-[#1e2024]">
                Creative designs.<br />
                <span className="text-[#e42b52]">Professional</span> printing.<br />
                <em className="font-serif text-[0.8em] font-normal tracking-normal">Your vision, our creation.</em>
              </h1>
              <p className="mt-8 max-w-xl text-base leading-7 text-[#686a70] sm:text-lg">
                From the first sketch to the final print, we make ideas feel real. Thoughtful graphic design and
                dependable printing for celebrations, businesses and everything in between.
              </p>
              <div className="mt-9 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
                <Button variant="coral" onClick={() => navigate('/products')}>
                  Explore the catalogue <ArrowRight size={16} />
                </Button>
                <Button variant="dark" onClick={() => navigate(templates[0] ? `/editor/${templates[0].id}` : '/templates')}>
                  <Sparkles size={16} /> Start Designing
                </Button>
                <LinkButton variant="outline" href={whatsappLink(settings, 'Hello Shrishti Creation Point, I have a design requirement.')} external>
                  <MessageCircle size={17} /> Contact on WhatsApp
                </LinkButton>
              </div>
              <div className="mt-12 flex flex-wrap items-center gap-x-8 gap-y-4 border-t border-[#e9e4de] pt-6 text-xs font-semibold text-[#777981]">
                <span className="flex items-center gap-2"><CheckCircle2 size={15} className="text-[#e42b52]" /> Personal attention</span>
                <span className="flex items-center gap-2"><CheckCircle2 size={15} className="text-[#e42b52]" /> Print-ready quality</span>
                <span className="flex items-center gap-2"><CheckCircle2 size={15} className="text-[#e42b52]" /> No login needed to design</span>
                <span className="flex items-center gap-2"><CheckCircle2 size={15} className="text-[#e42b52]" /> No online checkout</span>
              </div>
            </div>

            <Hero3D />
          </div>
        </Container>
      </Section>

      <section className="overflow-hidden border-y border-[#ebe5de] bg-[#f5f1eb] py-5" aria-label="What we print">
        <div className="marquee gap-10 text-sm font-semibold text-[#3c3e43]">
          {[0, 1].map((n) => (
            <div key={n} className="flex shrink-0 items-center gap-10 pr-10" aria-hidden={n === 1}>
              {['Invitations', 'Visiting cards', 'Flex banners', 'Brochures', 'Packaging', 'Books & magazines', 'Certificates', 'Stickers & labels', 'Calendars', 'T-shirts & mugs', 'Social media creatives', 'Brand identity'].map((label) => (
                <span key={label} className="flex items-center gap-10 whitespace-nowrap"><Sparkles size={14} className="text-[#e42b52]" />{label}</span>
              ))}
            </div>
          ))}
        </div>
      </section>

      <Section className="py-14 lg:py-16">
        <Container>
          <div className="grid grid-cols-2 gap-8 text-center lg:grid-cols-4">
            {[
              [`${totalProducts}+`, 'Products & services'],
              [`${categories.length}`, 'Categories'],
              [`${database.templates.length}`, 'Editable templates'],
              ['1 on 1', 'Personal attention'],
            ].map(([value, label]) => (
              <Reveal key={label}>
                <p className="font-serif text-5xl text-[#1e2024] sm:text-6xl">{value}</p>
                <p className="mt-2 text-xs font-bold uppercase tracking-[0.18em] text-[#8b8c91]">{label}</p>
              </Reveal>
            ))}
          </div>
        </Container>
      </Section>

      <Section>
        <Container>
          <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
            <div>
              <Eyebrow>Browse by category</Eyebrow>
              <h2 className="max-w-xl font-display text-4xl font-semibold leading-[0.98] tracking-[-0.03em] sm:text-5xl">
                {totalProducts}+ services,<br /><em className="font-serif font-normal">organised simply.</em>
              </h2>
            </div>
            <Link to="/categories" className="group flex items-center gap-2 text-sm font-bold text-[#e42b52]">
              See all categories <ArrowRight size={16} className="transition group-hover:translate-x-1" />
            </Link>
          </div>
          <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {categories.slice(0, 6).map((category) => (
              <CategoryCard
                key={category.id}
                category={category}
                count={activeProducts(database).filter((product) => product.categoryId === category.id).length}
              />
            ))}
          </div>
        </Container>
      </Section>

      <Section className="bg-[#1e2024] text-white">
        <Container>
          <div className="flex flex-col justify-between gap-8 lg:flex-row lg:items-end">
            <div>
              <Eyebrow light>Popular right now</Eyebrow>
              <h2 className="max-w-2xl font-display text-4xl font-semibold leading-[0.98] tracking-[-0.03em] sm:text-5xl">
                A catalogue built<br /><em className="font-serif font-normal text-[#ffaf70]">around your world.</em>
              </h2>
            </div>
            <LinkButton variant="outline" href="#/products" className="border-white/25 text-white hover:border-[#ffaf70] hover:text-[#ffaf70]">
              Browse all products <ArrowRight size={16} />
            </LinkButton>
          </div>
          <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {featured.map((product) => {
              const category = database.categories.find((item) => item.id === product.categoryId);
              return (
                <Link key={product.id} to={`/products/${product.id}`} className="group block text-left">
                  <div className="relative aspect-[1.03] overflow-hidden rounded-[1.25rem] bg-white/10">
                    <img src={product.image} alt={product.name} loading="lazy" className="h-full w-full object-cover opacity-90 transition duration-700 group-hover:scale-105 group-hover:opacity-100" />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#111316]/80 via-transparent to-transparent" />
                    <div className="absolute bottom-4 left-4 right-4 flex items-end justify-between gap-3">
                      <span className="max-w-[78%] font-display text-lg font-semibold leading-tight tracking-[-0.03em] text-white">{product.name}</span>
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-[#1e2024] transition group-hover:bg-[#ffaf70]"><ArrowUpRight size={16} /></span>
                    </div>
                    {product.featured ? (
                      <span className="absolute left-4 top-4 rounded-full bg-[#ffaf70] px-2.5 py-1 text-[9px] font-bold uppercase tracking-[0.14em] text-[#1e2024]">Popular</span>
                    ) : null}
                  </div>
                  <p className="mt-3 text-[11px] font-semibold text-white/45">{category?.shortName}</p>
                </Link>
              );
            })}
          </div>
        </Container>
      </Section>

      <Section className="bg-white">
        <Container>
          <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
            <div>
              <Eyebrow>Services</Eyebrow>
              <h2 className="max-w-xl font-display text-4xl font-semibold leading-[0.98] tracking-[-0.03em] sm:text-5xl">
                Everything your idea needs,<br /><em className="font-serif font-normal text-[#e42b52]">under one roof.</em>
              </h2>
            </div>
            <p className="max-w-sm text-sm leading-6 text-[#777981]">
              Design, print and finishing handled by one small studio — so your work stays consistent from screen to shelf.
            </p>
          </div>
          <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {services.map((service) => (
              <div
                key={service.title}
                className="group flex flex-col rounded-[1.25rem] border border-[#ebe5de] bg-[#fbfaf8] p-6 transition hover:-translate-y-1 hover:border-[#e42b52]/40 hover:shadow-[0_18px_40px_rgba(42,31,24,0.08)]"
              >
                <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#fff0e6] text-[#e42b52] transition group-hover:bg-[#e42b52] group-hover:text-white">
                  <service.icon size={20} />
                </span>
                <h3 className="mt-6 font-display text-xl font-semibold tracking-[-0.02em]">{service.title}</h3>
                <p className="mt-3 text-sm leading-6 text-[#777981]">{service.text}</p>
              </div>
            ))}
          </div>
        </Container>
      </Section>

      <Section>
        <Container className="grid gap-12 lg:grid-cols-[0.8fr_1.2fr] lg:items-end">
          <div>
            <Eyebrow>Ready-made directions</Eyebrow>
            <h2 className="max-w-md font-display text-4xl font-semibold leading-[0.98] tracking-[-0.03em] sm:text-5xl">
              Start with a template.<br /><em className="font-serif font-normal text-[#e42b52]">Make it yours.</em>
            </h2>
            <p className="mt-6 max-w-md text-base leading-7 text-[#686a70]">
              Pick a visual direction, then change only the details meant to be yours — names, dates, text, your logo
              and photos. Everything else stays exactly as the designer intended.
            </p>
            <LinkButton variant="outline" href="#/templates" className="mt-7">
              Browse all templates <ArrowRight size={16} />
            </LinkButton>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            {templates.map((template, index) => (
              <div key={template.id} className={index === 1 ? 'sm:translate-y-8' : ''}>
                <TemplateCard template={template} productName={database.products.find((p) => p.id === template.productId)?.name} />
              </div>
            ))}
          </div>
        </Container>
      </Section>

      <Section className="bg-[#f3eee7]">
        <Container className="grid gap-10 lg:grid-cols-[0.7fr_1.3fr]">
          <div>
            <Eyebrow>Simple by design</Eyebrow>
            <h2 className="max-w-sm font-display text-4xl font-semibold leading-[0.98] tracking-[-0.03em] sm:text-5xl">
              From idea to<br /><em className="font-serif font-normal">in-hand.</em>
            </h2>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {howItWorks.map((step) => (
              <div key={step.step} className="rounded-2xl bg-white p-5">
                <span className="text-xs font-black text-[#e42b52]">{step.step}</span>
                <h3 className="mt-8 font-display text-lg font-semibold tracking-[-0.02em]">{step.title}</h3>
                <p className="mt-2 text-sm leading-6 text-[#777981]">{step.text}</p>
              </div>
            ))}
          </div>
        </Container>
      </Section>

      <Section className="bg-white">
        <Container>
          <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
            <div>
              <Eyebrow>Selected work</Eyebrow>
              <h2 className="max-w-xl font-display text-4xl font-semibold leading-[0.98] tracking-[-0.03em] sm:text-5xl">
                The details make<br /><em className="font-serif font-normal">the difference.</em>
              </h2>
            </div>
            <Link to="/portfolio" className="group flex items-center gap-2 text-sm font-bold text-[#e42b52]">
              View the portfolio <ArrowRight size={16} className="transition group-hover:translate-x-1" />
            </Link>
          </div>
          <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {database.portfolio.filter((item) => item.status === 'active').slice(0, 3).map((item) => (
              <article key={item.id} className="group relative overflow-hidden rounded-[1.5rem]">
                <div className="relative aspect-[1.15] overflow-hidden">
                  <img src={item.image} alt={item.title} loading="lazy" className="h-full w-full object-cover transition duration-700 group-hover:scale-105" />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#1e2024]/80 via-[#1e2024]/5 to-transparent" />
                  <div className="absolute bottom-0 left-0 right-0 p-6 text-white">
                    <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.2em] text-[#ffbe82]">{item.type}</p>
                    <h3 className="font-display text-2xl font-semibold leading-tight tracking-[-0.02em]">{item.title}</h3>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </Container>
      </Section>

      <Section>
        <Container className="grid items-center gap-14 lg:grid-cols-[1fr_0.85fr]">
          <div>
            <Eyebrow>Why Shrishti Creation Point</Eyebrow>
            <h2 className="max-w-xl font-display text-4xl font-semibold leading-[0.98] tracking-[-0.03em] sm:text-5xl">
              Small studio care.<br /><em className="font-serif font-normal text-[#e42b52]">Big visual energy.</em>
            </h2>
            <p className="mt-7 max-w-lg text-base leading-7 text-[#686a70]">
              We are here for the moments where a good idea deserves to look its best. Proprietor Manoj Vishwakarma
              brings a hands-on, practical approach to every brief — from a wedding card in Shujalpur to a growing
              business identity.
            </p>
            <div className="mt-8 grid max-w-lg gap-4 sm:grid-cols-2">
              {whyChooseUs.map((item) => (
                <div key={item.title} className="rounded-2xl border border-[#ebe5de] bg-white p-4">
                  <p className="text-sm font-bold">{item.title}</p>
                  <p className="mt-2 text-xs leading-5 text-[#777981]">{item.text}</p>
                </div>
              ))}
            </div>
          </div>
          <div className="relative rounded-[2rem] bg-[#e42b52] p-8 text-white sm:p-12">
            <div className="absolute right-8 top-8 text-white/20"><Sparkles size={100} strokeWidth={1} /></div>
            <Quote size={28} className="text-[#ffbe82]" />
            <p className="relative mt-9 max-w-sm font-serif text-3xl italic leading-tight">
              “Good design should feel personal before it feels impressive.”
            </p>
            <div className="relative mt-12 border-t border-white/25 pt-5">
              <p className="text-sm font-bold">Manoj Vishwakarma</p>
              <p className="mt-1 text-xs text-white/65">Proprietor, Shrishti Creation Point</p>
            </div>
          </div>
        </Container>
      </Section>

      <section className="border-y border-[#ebe5de] bg-white px-5 py-16 sm:px-8 lg:px-10 lg:py-20">
        <Container>
          <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
            <div>
              <Eyebrow>Words from the studio</Eyebrow>
              <h2 className="font-display text-4xl font-semibold leading-[0.98] tracking-[-0.03em] sm:text-5xl">
                A few kind words,<br /><em className="font-serif font-normal">for now.</em>
              </h2>
            </div>
            <p className="max-w-xs text-xs leading-5 text-[#898a8e]">
              These are clearly-labelled sample placeholders and will be replaced with real customer testimonials.
            </p>
          </div>
          <div className="mt-12 grid gap-5 md:grid-cols-3">
            {database.testimonials.map((testimonial) => (
              <div key={testimonial.id} className="rounded-[1.25rem] border border-[#ebe5de] p-6">
                <div className="flex gap-1 text-[#e42b52]">
                  {[1, 2, 3, 4, 5].map((star) => <Sparkles key={star} size={14} fill="currentColor" />)}
                </div>
                <p className="mt-7 text-base leading-7 text-[#4b4d53]">{testimonial.quote}</p>
                <div className="mt-8 border-t border-[#ebe5de] pt-4">
                  <p className="text-sm font-bold">{testimonial.name}</p>
                  <p className="mt-1 text-xs text-[#8a8b90]">{testimonial.role}</p>
                </div>
              </div>
            ))}
          </div>
        </Container>
      </section>

      <section className="bg-[#ffaf70] px-5 py-16 sm:px-8 lg:px-10 lg:py-20">
        <Container className="flex flex-col justify-between gap-8 sm:flex-row sm:items-center">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#6e3024]">Have something in mind?</p>
            <h2 className="mt-3 max-w-2xl font-display text-4xl font-semibold leading-[0.95] tracking-[-0.03em] text-[#1e2024] sm:text-5xl">
              Let&apos;s turn your idea<br /><em className="font-serif font-normal">into something tangible.</em>
            </h2>
          </div>
          <LinkButton variant="dark" href={whatsappLink(settings, 'Hello Shrishti Creation Point, I would like to start a project.')} external className="self-start sm:self-auto">
            Start a WhatsApp enquiry <ArrowUpRight size={17} />
          </LinkButton>
        </Container>
      </section>

      <Section>
        <Container className="grid gap-12 lg:grid-cols-[0.8fr_1.2fr]">
          <div>
            <Eyebrow>Good to know</Eyebrow>
            <h2 className="max-w-sm font-display text-4xl font-semibold leading-[0.98] tracking-[-0.03em] sm:text-5xl">
              Questions,<br /><em className="font-serif font-normal text-[#e42b52]">answered.</em>
            </h2>
            <LinkButton variant="outline" href="#/faq" className="mt-7">
              Read all FAQs <ArrowRight size={16} />
            </LinkButton>
          </div>
          <div className="divide-y divide-[#ebe5de]">
            {faqs.slice(0, 4).map((faq) => (
              <div key={faq.question} className="py-5">
                <p className="text-base font-bold">{faq.question}</p>
                <p className="mt-2 max-w-2xl text-sm leading-6 text-[#777981]">{faq.answer}</p>
              </div>
            ))}
          </div>
        </Container>
      </Section>
    </>
  );
}

