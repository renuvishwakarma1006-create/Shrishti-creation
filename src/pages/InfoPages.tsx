import { useMemo, useState } from 'react';
import { ArrowUpRight, Camera, Clock, Mail, MapPin, MessageCircle, Minus, Phone, Plus, Printer, Sparkles } from 'lucide-react';
import { activeProducts, useCatalog } from '@/lib/store';
import { faqs, howItWorks, whyChooseUs } from '@/data/site';
import { ReviewsPanel } from '@/components/Reviews';
import { Button, Container, EmptyState, Modal, Eyebrow, Field, LinkButton, Section, TextArea, TextInput } from '@/components/ui';
import { mailLink, telLink, whatsappLink } from '@/lib/whatsapp';
import { useLang } from '@/lib/i18n';

/** The seven portfolio groups from the studio brief. A chip with no work yet still shows, with an honest empty state. */
export const PORTFOLIO_CATEGORIES = ['Wedding invitations', 'Festival designs', 'Business branding', 'Social media', 'Flex and advertising', 'Printing and stationery', 'Video and presentation'];

export function PortfolioPage() {
  const { tr } = useLang();
  const { database } = useCatalog();
  const items = database.portfolio.filter((item) => item.status === 'active').sort((a, b) => a.sortOrder - b.sortOrder);
  const types = useMemo(() => Array.from(new Set([...PORTFOLIO_CATEGORIES, ...items.map((item) => item.type)])), [items]);
  const [open, setOpen] = useState<string | null>(null);
  const opened = items.find((i) => i.id === open);
  const [filter, setFilter] = useState<string>('all');
  const visible = filter === 'all' ? items : items.filter((item) => item.type === filter);
  const settings = database.settings;

  return (
    <>
      <Section className="pb-10 pt-12 sm:pt-16">
        <Container>
          <Eyebrow>{tr('Our portfolio')}</Eyebrow>
          <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
            <h1 className="max-w-3xl font-display text-4xl font-semibold leading-[0.98] tracking-[-0.03em] sm:text-5xl lg:text-6xl">
              {tr('Work we are')}<br /><em className="font-serif font-normal text-[#e42b52]">{tr('glad to show.')}</em>
            </h1>
            <p className="max-w-sm text-sm leading-6 text-[#686a70]">
              {tr('Invitations, festival designs, branding, social media, flex advertising, printing and video. Sample imagery is labelled until the studio supplies its own finished work.')}
            </p>
          </div>
        </Container>
      </Section>

      <Container className="pb-8">
        <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-none">
          <button
            type="button"
            onClick={() => setFilter('all')}
            className={`whitespace-nowrap rounded-full border px-4 py-2.5 text-xs font-bold transition ${filter === 'all' ? 'border-[#1e2024] bg-[#1e2024] text-white' : 'border-[#e4ddd4] text-[#62646b] hover:border-[#e42b52] hover:text-[#e42b52]'}`}
          >
            {tr('All work')}
          </button>
          {types.map((type) => (
            <button
              key={type}
              type="button"
              onClick={() => setFilter(type)}
              className={`whitespace-nowrap rounded-full border px-4 py-2.5 text-xs font-bold transition ${filter === type ? 'border-[#1e2024] bg-[#1e2024] text-white' : 'border-[#e4ddd4] text-[#62646b] hover:border-[#e42b52] hover:text-[#e42b52]'}`}
            >
              {tr(type)}
            </button>
          ))}
        </div>
      </Container>

      <Container className="pb-20">
        {visible.length === 0 ? (
          <EmptyState title={tr('Nothing in this category yet.')} text={tr('The studio is still adding finished work here. Try another filter, or tell us what you need.')} action={<LinkButton variant="coral" href="/services">{tr('Start Your Design')}</LinkButton>} />
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {visible.map((item, index) => (
              <article key={item.id} className={`group relative overflow-hidden rounded-[1.5rem] ${index === 0 ? 'sm:col-span-2' : ''}`}>
                <button type="button" onClick={() => setOpen(item.id)} aria-label={tr('View {name} full size', { name: tr(item.title) })} className="absolute inset-0 z-10 cursor-zoom-in" />
                <div className={`relative overflow-hidden ${index === 0 ? 'aspect-[1.9]' : 'aspect-[1.15]'}`}>
                  <img src={item.image} alt={tr(item.title)} loading="lazy" className="h-full w-full object-cover transition duration-700 group-hover:scale-105" />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#1e2024]/80 via-[#1e2024]/5 to-transparent" />
                  <div className="absolute bottom-0 left-0 right-0 p-6 text-white">
                    <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.2em] text-[#ffbe82]">{tr(item.type)}</p>
                    <h3 className={`${index === 0 ? 'text-3xl' : 'text-2xl'} font-display font-semibold leading-tight tracking-[-0.02em]`}>{tr(item.title)}</h3>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </Container>

      {opened ? (
        <Modal open onClose={() => setOpen(null)} maxWidth="max-w-4xl" labelledBy="portfolio-modal-title">
          <img src={opened.image} alt={tr(opened.title)} className="max-h-[75vh] w-full object-contain bg-[#f5f1eb]" />
          <div className="p-5"><p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#e42b52]">{tr(opened.type)}</p><h2 id="portfolio-modal-title" className="mt-1 font-display text-xl font-semibold">{tr(opened.title)}</h2><p className="mt-1 text-[11px] text-[#99999e]">{tr('Images may be illustrative samples until the studio adds its own finished work.')}</p></div>
          <div className="px-5 pb-6"><ReviewsPanel target="portfolio" targetId={opened.id} label={opened.title} compact /></div>
        </Modal>
      ) : null}

      <section className="bg-[#ffaf70] px-5 py-16 sm:px-8 lg:px-10">
        <Container className="flex flex-col justify-between gap-8 sm:flex-row sm:items-center">
          <h2 className="max-w-xl font-display text-3xl font-semibold leading-[1] tracking-[-0.03em] text-[#1e2024] sm:text-4xl">
            {tr('Want your project to look like this?')}
          </h2>
          <LinkButton variant="dark" href={whatsappLink(settings, 'Hello, I saw your portfolio and would like to discuss a project.')} external>
            {tr('Start an enquiry')} <ArrowUpRight size={16} />
          </LinkButton>
        </Container>
      </section>
    </>
  );
}

export function AboutPage() {
  const { tr } = useLang();
  const { database } = useCatalog();
  const settings = database.settings;
  const stats = [
    { label: tr('Design categories'), value: String(database.categories.length) },
    { label: tr('Services listed'), value: String(activeProducts(database).length) },
  ];

  return (
    <>
      <Section className="pb-12 pt-12 sm:pt-16">
        <Container className="grid items-center gap-14 lg:grid-cols-[1.05fr_0.95fr]">
          <div>
            <Eyebrow>{tr('About the studio')}</Eyebrow>
            <h1 className="max-w-2xl font-display text-4xl font-semibold leading-[0.98] tracking-[-0.03em] sm:text-5xl lg:text-6xl">
              {tr('A small studio with a')}<br /><em className="font-serif font-normal text-[#e42b52]">{tr('big visual energy.')}</em>
            </h1>
            <p className="mt-7 max-w-lg text-base leading-7 text-[#686a70]">
              {tr('Shrishti Creation Point is a graphic design and printing studio in {place}. We work with families, businesses and institutions across the region — designing the artwork and handling the printing under one roof, so nothing is lost between the idea and the press.', { place: tr(settings.addressLine2) })}
            </p>
            <p className="mt-5 max-w-lg text-base leading-7 text-[#686a70]">
              {tr('Proprietor Manoj Vishwakarma keeps every project personal. You speak to the person doing the work, you see a proof before printing, and you get honest advice about paper, finish and quantities.')}
            </p>
          </div>
          <div className="rounded-[2rem] bg-[#1e2024] p-8 text-white sm:p-12">
            <p className="font-serif text-3xl italic leading-tight">{tr('“Good design should feel personal before it feels impressive.”')}</p>
            <div className="mt-10 border-t border-white/20 pt-5">
              <p className="text-sm font-bold">Manoj Vishwakarma</p>
              <p className="mt-1 text-xs text-white/60">{tr('Proprietor, {name}', { name: tr(settings.studioName) })}</p>
            </div>
            <div className="mt-10 grid grid-cols-3 gap-4">
              {stats.map((stat) => (
                <div key={stat.label}>
                  <p className="font-display text-3xl font-semibold tracking-[-0.03em] text-[#ffaf70]">{stat.value}</p>
                  <p className="mt-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-white/45">{stat.label}</p>
                </div>
              ))}
            </div>
          </div>
        </Container>
      </Section>

      <Section className="bg-[#f5f1eb] py-16">
        <Container>
          <Eyebrow>{tr('What we stand for')}</Eyebrow>
          <h2 className="max-w-2xl font-display text-3xl font-semibold tracking-[-0.03em] sm:text-4xl">
            {tr('Care in the details, honesty in the advice.')}
          </h2>
          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {whyChooseUs.map((item) => (
              <div key={item.title} className="rounded-2xl bg-white p-6">
                <Sparkles size={18} className="text-[#e42b52]" />
                <h3 className="mt-5 font-display text-lg font-semibold tracking-[-0.03em]">{tr(item.title)}</h3>
                <p className="mt-2 text-sm leading-6 text-[#777981]">{tr(item.text)}</p>
              </div>
            ))}
          </div>
        </Container>
      </Section>

      <Section className="py-16">
        <Container>
          <Eyebrow>{tr('How we work')}</Eyebrow>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {howItWorks.map((step) => (
              <div key={step.step} className="rounded-2xl border border-[#ebe5de] p-5">
                <span className="text-xs font-black text-[#e42b52]">{step.step}</span>
                <h3 className="mt-6 font-display text-lg font-semibold tracking-[-0.03em]">{tr(step.title)}</h3>
                <p className="mt-2 text-sm leading-6 text-[#777981]">{tr(step.text)}</p>
              </div>
            ))}
          </div>
        </Container>
      </Section>

      <Section className="bg-[#1e2024] py-16 text-white">
        <Container className="grid gap-8 sm:grid-cols-3">
          <div className="flex items-start gap-4">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/10 text-[#ffaf70]"><Printer size={20} /></span>
            <div><p className="font-bold">{tr('Design + print together')}</p><p className="mt-2 text-sm leading-6 text-white/50">{tr('Artwork and printing handled in one place.')}</p></div>
          </div>
          <div className="flex items-start gap-4">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/10 text-[#ffaf70]"><Camera size={20} /></span>
            <div><p className="font-bold">{tr('Proofs before printing')}</p><p className="mt-2 text-sm leading-6 text-white/50">{tr('You approve what you see, every time.')}</p></div>
          </div>
          <div className="flex items-start gap-4">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/10 text-[#ffaf70]"><MessageCircle size={20} /></span>
            <div><p className="font-bold">{tr('Talk to a person')}</p><p className="mt-2 text-sm leading-6 text-white/50">{tr('WhatsApp the studio directly, no queues.')}</p></div>
          </div>
        </Container>
      </Section>
    </>
  );
}

export function ContactPage() {
  const { tr } = useLang();
  const { database } = useCatalog();
  const settings = database.settings;
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [requirement, setRequirement] = useState('');
  const [notice, setNotice] = useState('');

  const message = `Hello ${settings.studioName},\n\nMy name is ${name || '____'} (phone ${phone || '____'}).\n\nMy requirement: ${requirement || '____'}\n\nPlease share the options and a quotation.`;

  return (
    <>
      <Section className="pb-12 pt-12 sm:pt-16">
        <Container>
          <Eyebrow>{tr('Contact us')}</Eyebrow>
          <h1 className="max-w-3xl font-display text-4xl font-semibold leading-[0.98] tracking-[-0.03em] sm:text-5xl lg:text-6xl">
            {tr('Tell us what you')}<br /><em className="font-serif font-normal text-[#e42b52]">{tr('need made.')}</em>
          </h1>
        </Container>
      </Section>

      <Container className="pb-20">
        <div className="grid gap-10 lg:grid-cols-[1fr_0.9fr]">
          <div className="rounded-[1.5rem] border border-[#ebe5de] bg-white p-6 sm:p-8">
            <h2 className="font-display text-2xl font-semibold tracking-[-0.02em]">{tr('Send your requirement')}</h2>
            <p className="mt-2 text-sm leading-6 text-[#777981]">
              {tr('Fill this in and we will open WhatsApp with your message ready. You press send yourself — nothing is sent from this page automatically.')}
            </p>
            <div className="mt-6 space-y-5">
              <Field label={tr('Your name')}>
                <TextInput value={name} onChange={(event) => setName(event.target.value)} placeholder={tr('e.g. Ramesh Sharma')} />
              </Field>
              <Field label={tr('Phone number')}>
                <TextInput value={phone} onChange={(event) => setPhone(event.target.value)} placeholder={tr('10-digit mobile number')} inputMode="tel" />
              </Field>
              <Field label={tr('What do you need?')} hint={tr('Mention the product, size, quantity and any deadline you have.')}>
                <TextArea rows={5} value={requirement} onChange={(event) => setRequirement(event.target.value)} placeholder={tr('e.g. 200 wedding invitation cards, 5 × 7 in, gold foil, needed by 20 December')} />
              </Field>
              <div className="flex flex-col gap-3 sm:flex-row">
                <LinkButton variant="whatsapp" href={whatsappLink(settings, message)} external className="justify-center">
                  <MessageCircle size={16} /> {tr('Send on WhatsApp')}
                </LinkButton>
                <Button variant="outline" onClick={() => { navigator.clipboard?.writeText(message).then(() => setNotice(tr('Enquiry copied. Paste it wherever you like.'))).catch(() => setNotice(tr('Could not copy — please type it in WhatsApp.'))); }}>
                  {tr('Copy message')}
                </Button>
              </div>
              {notice ? <p className="text-xs font-semibold text-[#1f8a52]">{notice}</p> : null}
            </div>
          </div>

          <div className="space-y-5">
            <div className="rounded-[1.5rem] border border-[#ebe5de] bg-[#faf8f5] p-6 sm:p-8">
              <p className="detail-label">{tr('Studio details')}</p>
              <div className="mt-5 space-y-4 text-sm text-[#4b4d53]">
                <a href={telLink(settings)} className="flex items-start gap-3 transition hover:text-[#e42b52]">
                  <Phone size={17} className="mt-0.5 shrink-0 text-[#e42b52]" /> {settings.phone}
                </a>
                <a href={mailLink(settings)} className="flex items-start gap-3 transition hover:text-[#e42b52]">
                  <Mail size={17} className="mt-0.5 shrink-0 text-[#e42b52]" /> {settings.email}
                </a>
                <span className="flex items-start gap-3">
                  <MapPin size={17} className="mt-0.5 shrink-0 text-[#e42b52]" /> {tr(settings.addressLine1)}, {tr(settings.addressLine2)}
                </span>
                <span className="flex items-start gap-3">
                  <Clock size={17} className="mt-0.5 shrink-0 text-[#e42b52]" /> {tr(settings.openingHours)}
                </span>
              </div>
              <LinkButton variant="dark" href={whatsappLink(settings, `Hello ${settings.studioName}, I have a question.`)} external className="mt-7 w-full justify-center">
                {tr('Chat on WhatsApp')} <ArrowUpRight size={15} />
              </LinkButton>
            </div>

            <div className="rounded-[1.5rem] bg-[#1e2024] p-6 text-white sm:p-8">
              <p className="detail-label text-[#ffaf70]">{tr('Good to know')}</p>
              <ul className="mt-5 space-y-3 text-sm leading-6 text-white/60">
                <li>{tr('Replies usually come during studio hours, Monday to Saturday.')}</li>
                <li>{tr('There is no online payment — quotations and confirmations happen on WhatsApp.')}</li>
                <li>{tr('Local pick-up is at the studio; other locations can be discussed in your enquiry.')}</li>
              </ul>
              <a href={settings.instagramUrl} target="_blank" rel="noreferrer" className="mt-6 inline-flex items-center gap-2 text-sm font-bold text-[#ffaf70]">
                {tr('Follow {handle}', { handle: settings.instagramHandle })} <ArrowUpRight size={15} />
              </a>
            </div>
          </div>
        </div>
      </Container>
    </>
  );
}

export function FaqPage() {
  const { tr } = useLang();
  const { database } = useCatalog();
  const [open, setOpen] = useState<number | null>(0);

  return (
    <>
      <Section className="pb-10 pt-12 sm:pt-16">
        <Container>
          <Eyebrow>{tr('Frequently asked questions')}</Eyebrow>
          <h1 className="max-w-3xl font-display text-4xl font-semibold leading-[0.98] tracking-[-0.03em] sm:text-5xl lg:text-6xl">
            {tr('Questions,')}<br /><em className="font-serif font-normal text-[#e42b52]">{tr('answered.')}</em>
          </h1>
        </Container>
      </Section>

      <Container className="pb-20">
        <div className="divide-y divide-[#ebe5de] rounded-[1.5rem] border border-[#ebe5de] bg-white px-6 sm:px-8">
          {faqs.map((faq, index) => (
            <div key={faq.question} className="py-6">
              <button
                type="button"
                onClick={() => setOpen(open === index ? null : index)}
                className="flex w-full items-center justify-between gap-6 text-left"
                aria-expanded={open === index}
              >
                <span className="text-base font-bold sm:text-lg">{tr(faq.question)}</span>
                <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#e4ddd4] transition ${open === index ? 'bg-[#e42b52] text-white' : 'text-[#e42b52]'}`}>
                  {open === index ? <Minus size={16} /> : <Plus size={16} />}
                </span>
              </button>
              {open === index ? <p className="mt-4 max-w-3xl text-sm leading-7 text-[#777981]">{tr(faq.answer)}</p> : null}
            </div>
          ))}
        </div>

        <div className="mt-10 flex flex-col items-center gap-4 rounded-[1.5rem] bg-[#f5f1eb] p-8 text-center">
          <p className="text-base font-bold">{tr('Still have a question?')}</p>
          <p className="max-w-md text-sm leading-6 text-[#777981]">{tr('Send it to the studio on WhatsApp and we will answer honestly, even if the answer is that we are not the right fit.')}</p>
          <LinkButton variant="coral" href={whatsappLink(database.settings, 'Hello, I have a question about your design and printing services.')} external>
            {tr('Ask on WhatsApp')} <ArrowUpRight size={15} />
          </LinkButton>
        </div>
      </Container>
    </>
  );
}

export function PrivacyPage() {
  const { tr } = useLang();
  const { database } = useCatalog();
  const settings = database.settings;
  const sections = [
    { title: 'What we collect', body: 'When you send an enquiry we receive the details you choose to share — your name, phone number, the product you are interested in, your printing preferences and any notes. If you pay online, the payment is processed by Razorpay; we receive only the payment status and reference, never your card, UPI PIN or bank details.' },
    { title: 'Why we collect it', body: 'Only to prepare your quotation, produce your design and printing, and reply to you. We do not build advertising profiles and we do not sell your information.' },
    { title: 'How it is stored', body: 'Enquiries and saved designs are stored in our studio database. Design previews are kept in a private storage bucket and shared only through a link you send us. No payment information is ever collected, because there is no online checkout.' },
    { title: 'Sharing', body: 'We do not share your details with third parties, except where a printer or courier needs the minimum information required to complete your job — and only for that job.' },
    { title: 'Your control', body: 'Ask us to correct or delete the information we hold about you at any time. Send the request on WhatsApp or by email and we will act on it.' },
    { title: 'Cookies and analytics', body: 'The site keeps a small amount of data in your browser to remember your saved designs. We do not use advertising trackers.' },
  ];

  return (
    <Section className="pb-20 pt-12 sm:pt-16">
      <Container className="max-w-3xl">
        <Eyebrow>{tr('Privacy policy')}</Eyebrow>
        <h1 className="font-display text-4xl font-semibold leading-[1] tracking-[-0.03em] sm:text-5xl">{tr('How we handle your information.')}</h1>
        <p className="mt-5 text-sm leading-7 text-[#777981]">
          {tr('This is a plain-language summary of how {name} treats the information you share with us through this website. It is not a substitute for legal advice.', { name: tr(settings.studioName) })}
        </p>
        <div className="mt-10 space-y-8">
          {sections.map((section) => (
            <div key={section.title}>
              <h2 className="font-display text-xl font-semibold tracking-[-0.03em]">{tr(section.title)}</h2>
              <p className="mt-3 text-sm leading-7 text-[#686a70]">{tr(section.body)}</p>
            </div>
          ))}
        </div>
        <p className="mt-10 text-xs leading-6 text-[#99999e]">
          {tr('Questions about this policy? Contact {email} or call {phone}.', { email: settings.email, phone: settings.phone })}
        </p>
      </Container>
    </Section>
  );
}

export function TermsPage() {
  const { tr } = useLang();
  const { database } = useCatalog();
  const settings = database.settings;
  const sections = [
    { title: 'Quotations, not prices', body: 'This website shows services and options, not fixed prices. Every job is quoted individually on WhatsApp after we understand the size, material, finish and quantity. A quotation is valid for the period stated in it.' },
    { title: 'Design work', body: 'Original artwork created specifically for you is prepared as agreed in your quotation. Images or text you supply must be yours to use, or properly licensed.' },
    { title: 'Your content and approvals', body: 'You confirm that any text, images and logos you supply are yours to use. Nothing is printed until you approve the proof. Please check spelling, dates and numbers carefully on the proof — approvals are taken as final.' },
    { title: 'Reasonable variation', body: 'Printed colour can vary slightly between screens, machines and paper stocks. Small variations in trim and finish are normal in printing and are not treated as defects.' },
    { title: 'Payments and delivery', body: 'Payment terms, advance amounts and delivery or pick-up arrangements are agreed in your quotation. Local work is usually collected from the studio; other locations are confirmed individually.' },
    { title: 'Service availability', body: 'We aim to keep this site accurate, but services, samples and options can change. Sample imagery and placeholder content are labelled as such.' },
  ];

  return (
    <Section className="pb-20 pt-12 sm:pt-16">
      <Container className="max-w-3xl">
        <Eyebrow>{tr('Terms & conditions')}</Eyebrow>
        <h1 className="font-display text-4xl font-semibold leading-[1] tracking-[-0.03em] sm:text-5xl">{tr('The basis on which we work.')}</h1>
        <p className="mt-5 text-sm leading-7 text-[#777981]">
          {tr('These terms describe how {name} handles design and printing work requested through this website. They are written in plain language for clarity and are not a substitute for legal advice.', { name: tr(settings.studioName) })}
        </p>
        <div className="mt-10 space-y-8">
          {sections.map((section) => (
            <div key={section.title}>
              <h2 className="font-display text-xl font-semibold tracking-[-0.03em]">{tr(section.title)}</h2>
              <p className="mt-3 text-sm leading-7 text-[#686a70]">{tr(section.body)}</p>
            </div>
          ))}
        </div>
        <p className="mt-10 text-xs leading-6 text-[#99999e]">
          {tr('For anything unclear, message the studio on WhatsApp before confirming your order.')}
        </p>
      </Container>
    </Section>
  );
}

/** Shared layout for the Razorpay-required policy pages. Anything the owner must confirm is marked in brackets. */
function PolicyShell({ eyebrow, title, intro, sections, testId }: { eyebrow: string; title: string; intro: string; sections: { title: string; body: string }[]; testId: string }) {
  const { tr } = useLang();
  const { database } = useCatalog();
  const settings = database.settings;
  return (
    <Section className="pb-20 pt-12 sm:pt-16">
      <Container className="max-w-3xl" >
        <div data-testid={testId}>
          <Eyebrow>{tr(eyebrow)}</Eyebrow>
          <h1 className="font-display text-4xl font-semibold leading-[1] tracking-[-0.03em] sm:text-5xl">{tr(title)}</h1>
          <p className="mt-5 text-sm leading-7 text-[#777981]">{tr(intro)}</p>
          <div className="mt-10 space-y-8">
            {sections.map((s) => (
              <div key={s.title}>
                <h2 className="font-display text-xl font-semibold tracking-[-0.03em]">{tr(s.title)}</h2>
                <p className="mt-3 text-sm leading-7 text-[#686a70]">{tr(s.body)}</p>
              </div>
            ))}
          </div>
          <div className="mt-10 rounded-2xl border border-[#eadfd3] bg-white p-5 text-sm leading-7 text-[#686a70]">
            <p className="font-bold text-[#1e2024]">{tr(settings.studioName)}</p>
            <p>{tr('Phone / WhatsApp: {value}', { value: settings.phone || '[Owner to add]' })}</p>
            <p>{tr('Email: {value}', { value: settings.email || '[Owner to add]' })}</p>
            <p>{tr('Address: {value}', { value: [tr(settings.addressLine1), tr(settings.addressLine2)].filter(Boolean).join(', ') || '[Owner to add]' })}</p>
          </div>
        </div>
      </Container>
    </Section>
  );
}

export function RefundPolicyPage() {
  return (
    <PolicyShell testId="refund-policy" eyebrow="Refund & cancellation" title="Cancellations and refunds." intro="How cancellations, revisions and refunds work for design and printing orders. Items in square brackets are for the studio owner to confirm before this page is relied on."
      sections={[
        { title: 'Before work starts', body: 'You can cancel an order before design or printing work has started. Any amount already paid for work that has not started is returned to the original payment method. [Owner to confirm: refund time, for example number of working days.]' },
        { title: 'After design work has started', body: 'Design time already spent is charged. The part of the payment that covers work not yet done is returned. The final amount is stated in your quotation or confirmed on WhatsApp before any deduction.' },
        { title: 'Printed and custom items', body: 'Printed items made to your approved proof cannot be returned or refunded unless they are damaged, wrongly printed compared with the approved proof, or not delivered. Report the problem with a photo within [Owner to confirm: number of days] of receiving the order.' },
        { title: 'Revisions', body: 'The number of design revisions included is stated in your quotation. Extra revisions may be charged and are agreed with you before the work is done.' },
        { title: 'Failed or duplicate payments', body: 'If money is deducted but the order shows as unpaid, or you are charged twice, contact the studio with your order number and payment reference. Duplicate or failed charges are returned after we confirm them with the payment gateway.' },
        { title: 'How a refund is paid', body: 'Approved refunds are sent back to the original payment method through the payment gateway. Your bank decides how long the amount takes to appear.' },
      ]} />
  );
}

export function DeliveryPolicyPage() {
  return (
    <PolicyShell testId="delivery-policy" eyebrow="Delivery policy" title="How you receive your order." intro="What you receive and how, for digital designs and for printed products. Items in square brackets are for the studio owner to confirm."
      sections={[
        { title: 'Digital designs', body: 'Finished designs are shared as files (for example PDF, JPG or PNG) on WhatsApp or email, or as a link to the design. You approve a digital proof first. Final files are released after payment is confirmed.' },
        { title: 'Printed products', body: 'Printed work starts after you approve the proof and the payment is confirmed. The expected time is given in your quotation. [Owner to confirm: usual printing time for each product type.]' },
        { title: 'Pick-up and delivery', body: 'Local orders are usually collected from the studio. For other locations the delivery method, cost and time are agreed with you before you pay. We do not promise delivery dates that are not in your quotation.' },
        { title: 'Delays', body: 'If something could delay your order, such as a change to the artwork or a problem with materials, we tell you as early as possible on WhatsApp.' },
        { title: 'Damaged or wrong items', body: 'Check your order when you receive it. If it is damaged or does not match the approved proof, contact the studio with photos. See the Refund and cancellation policy for what happens next.' },
      ]} />
  );
}
