import { useLang } from '@/lib/i18n';
import { LANGUAGES, type Lang } from '@/data/translations';
import { useDepthMotion } from '@/components/Motion3D';
import { useEffect, useState, type ReactNode } from 'react';
import { ArrowUpRight, Briefcase, Globe, Home, Images, Info, Instagram, Layers, Mail, MapPin, Menu, MessageCircle, Phone, Sparkles, X } from 'lucide-react';
import { Link, useRouter } from '@/lib/router';
import { useCatalog } from '@/lib/store';
import { navigation } from '@/data/site';
import { mailLink, telLink, whatsappLink } from '@/lib/whatsapp';
import { BrandMark, Container } from '@/components/ui';
import { useCart } from '@/lib/cart';
import { QuickStartHost, openQuickStart } from '@/components/QuickStart';
import { ChatAssistant } from '@/components/ChatAssistant';
import type { WebsiteSettings } from '@/lib/types';

/** One shell for every page: promo bar, sticky header, page content, footer and WhatsApp button. */

const navIcons: Record<string, typeof Home> = {
  '/': Home,
  '/services': Layers,
  '/business': Briefcase,
  '/pricing': Sparkles,
  '/portfolio': Images,
  '/about': Info,
  '/contact': Phone,
};

export function LanguageSwitcher({ className = '' }: { className?: string }) {
  const { lang, setLang, t } = useLang();
  return (
    <label className={`inline-flex items-center gap-1.5 rounded-full border border-[#e4ddd4] bg-white px-3 py-1.5 text-xs font-bold text-[#1e2024] ${className}`}>
      <Globe size={14} className="text-[#e42b52]" aria-hidden />
      <span className="sr-only">{t('lang.label')}</span>
      <select aria-label={t('lang.label')} value={lang} onChange={(e) => setLang(e.target.value as Lang)} className="cursor-pointer bg-transparent outline-none" data-testid="language-select">
        {LANGUAGES.map((l) => <option key={l.code} value={l.code}>{l.native}</option>)}
      </select>
    </label>
  );
}

function Header() {
  const { t, tr } = useLang();
  const { database } = useCatalog();
  const settings = database.settings;
  const [open, setOpen] = useState(false);
  const { path } = useRouter();

  useEffect(() => {
    setOpen(false);
  }, [path]);

  return (
    <header className="sticky top-0 z-40 border-b border-[#ebe7e1]/80 bg-[#fbfaf8]/90 backdrop-blur-xl">
      <div className="mx-auto flex max-w-[1320px] items-center justify-between px-5 py-2 sm:px-8 lg:px-10">
        <Link to="/" aria-label={tr('Go to home')}>
          <BrandMark compact />
        </Link>

        <nav className="hidden items-center gap-3.5 xl:flex 2xl:gap-6" aria-label={tr('Primary')}>
          {navigation.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className="nav-link whitespace-nowrap text-[12.5px] 2xl:text-sm"
              activeClassName="text-[#e42b52]"
            >
              {t(item.key)}
            </Link>
          ))}
        </nav>

        <div className="hidden items-center gap-3 sm:flex">
          <CartLink />
          <button type="button" onClick={() => openQuickStart()} className="button-coral whitespace-nowrap px-4 py-3 text-xs 2xl:px-5 2xl:text-sm" data-testid="header-start">
            <Sparkles size={15} /> {t('cta.start')}
          </button>
          <LanguageSwitcher />
          <a
            href={whatsappLink(settings, 'Hello Shrishti Creation Point, I would like to start a design project.')}
            target="_blank"
            rel="noreferrer"
            aria-label={tr('Chat on WhatsApp')}
            title={tr('Chat on WhatsApp')}
            className="hidden h-11 w-11 2xl:flex items-center justify-center rounded-full bg-[#25d366] text-white shadow-[0_10px_22px_rgba(37,211,102,0.25)] transition hover:-translate-y-0.5"
          >
            <MessageCircle size={19} />
          </a>
          <Link to="/admin" className="hidden rounded-full border border-[#e4ddd4] px-3 py-1.5 text-[11px] font-bold text-[#5d616a] transition hover:border-[#e42b52] hover:text-[#e42b52] xl:inline-block" data-testid="owner-login-link">{tr('Owner login')}</Link>
        </div>

        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          className="rounded-xl border border-[#e8e1d9] p-2.5 xl:hidden"
          aria-label={tr('Toggle menu')}
          aria-expanded={open}
        >
          {open ? <X size={20} /> : <Menu size={20} />}
        </button>
      </div>

      {open ? (
        <div className="border-t border-[#ebe7e1] bg-[#fbfaf8] px-5 py-5 xl:hidden">
          <button type="button" onClick={() => { setOpen(false); openQuickStart(); }} className="button-coral w-full justify-center">
            <Sparkles size={15} /> {t('cta.start')}
          </button>
          <div className="mt-3 flex justify-center"><LanguageSwitcher /></div>
          <p className="mt-3 text-center text-[11px] font-semibold text-[#99999e]">
            {tr('New here? Tell us what you need — no login needed.')}
          </p>

          <div className="mt-5 flex flex-col gap-1">
            {navigation.map((item) => {
              const Icon = navIcons[item.to] ?? Sparkles;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className="flex items-center gap-3 rounded-xl px-3 py-3 text-left text-sm font-bold text-[#3c3e43] transition hover:bg-white"
                >
                  <Icon size={17} className="text-[#e42b52]" />
                  {t(item.key)}
                </Link>
              );
            })}
          </div>

          <div className="mt-5 flex flex-col gap-3 border-t border-[#ebe7e1] pt-5">
            <a href={whatsappLink(settings, 'Hello Shrishti Creation Point, I would like to start a design project.')} target="_blank" rel="noreferrer" className="button-dark justify-center">
              <MessageCircle size={15} /> {tr('Chat on WhatsApp')}
            </a>
            <Link to="/admin" className="text-center text-xs font-bold text-[#5d616a]">{tr('Owner login')}</Link>
          </div>
        </div>
      ) : null}
    </header>
  );
}

function Footer() {
  const { t, tr } = useLang();
  const { database } = useCatalog();
  const settings = database.settings;

  const explore = navigation.slice(0, 7);
  const support = [
    { label: t('footer.rate'), to: '/reviews' },
    { label: tr('Frequently asked questions'), to: '/faq' },
    { label: tr('Business solutions'), to: '/business' },
    { label: tr('Our work'), to: '/portfolio' },
    { label: tr('Pricing details'), to: '/pricing' },
    { label: tr('Privacy policy'), to: '/privacy' },
    { label: tr('Terms & conditions'), to: '/terms' },
    { label: tr('Refund & cancellation'), to: '/refund-policy' },
    { label: tr('Delivery policy'), to: '/delivery-policy' },
    { label: tr('Contact the studio'), to: '/contact' },
    { label: tr('Owner login'), to: '/admin' },
  ];

  return (
    <footer className="overflow-hidden bg-[#1e2024] px-5 pb-10 pt-16 text-white sm:px-8 lg:px-10">
      <Container className="mb-14">
        <p className="text-xs font-semibold text-white/80">{tr('Crafted by hand in Shujalpur Mandi. Designed for your occasion.')}</p>
        <p className="nv-big mt-5 select-none" aria-hidden="true" data-testid="footer-wordmark">Shrishti</p>
      </Container>
      <Container className="grid gap-12 md:grid-cols-2 lg:grid-cols-[1.15fr_0.8fr_0.8fr_0.9fr]">
        <div>
          <span className="inline-flex rounded-2xl bg-white p-3"><BrandMark /></span>
          <p className="mt-6 max-w-xs text-sm leading-6 text-white/50">
            {tr('All design & printing solutions for people, brands and celebrations in Shujalpur mandi.')}
          </p>
          <a href={whatsappLink(settings, 'Hello Shrishti Creation Point, I have a design requirement.')} target="_blank" rel="noreferrer" className="mt-6 inline-flex items-center gap-2 text-sm font-bold text-[#ffaf70]">
            {tr('Talk to the studio')} <ArrowUpRight size={15} />
          </a>
        </div>

        <div>
          <p className="footer-heading">{tr('Explore')}</p>
          <div className="mt-5 space-y-3 text-sm text-white/55">
            {explore.map((item) => (
              <Link key={item.to} to={item.to} className="block transition hover:text-white">
                {t(item.key)}
              </Link>
            ))}
          </div>
        </div>

        <div>
          <p className="footer-heading">{tr('Support')}</p>
          <div className="mt-5 space-y-3 text-sm text-white/55">
            {support.map((item) => (
              <Link key={item.to} to={item.to} className="block transition hover:text-white">
                {item.label}
              </Link>
            ))}
          </div>
        </div>

        <div>
          <p className="footer-heading">{tr('Contact')}</p>
          <div className="mt-5 space-y-3 text-sm text-white/55">
            <a href={telLink(settings)} className="flex items-start gap-2 transition hover:text-white">
              <Phone size={15} className="mt-0.5 shrink-0" />
              {settings.phone}
            </a>
            <a href={mailLink(settings)} className="flex items-start gap-2 transition hover:text-white">
              <Mail size={15} className="mt-0.5 shrink-0" />
              {settings.email}
            </a>
            <span className="flex items-start gap-2">
              <MapPin size={15} className="mt-0.5 shrink-0" />
              {tr(settings.addressLine1)},<br />
              {tr(settings.addressLine2)}
            </span>
            <a href={settings.instagramUrl} target="_blank" rel="noreferrer" className="flex items-center gap-2 transition hover:text-white">
              <Instagram size={16} />
              {settings.instagramHandle}
            </a>
            <div className="flex gap-3 pt-3">
              <a href={settings.instagramUrl} target="_blank" rel="noreferrer" aria-label="Instagram" className="social-dot"><Instagram size={17} /></a>
              <a href={whatsappLink(settings)} target="_blank" rel="noreferrer" aria-label="WhatsApp" className="social-dot"><MessageCircle size={17} /></a>
              <a href={telLink(settings)} aria-label={tr('Call the studio')} className="social-dot"><Phone size={17} /></a>
              <a href={mailLink(settings)} aria-label={tr('Email the studio')} className="social-dot"><Mail size={17} /></a>
            </div>
            <p className="pt-2 text-xs leading-5 text-white/35">{tr(settings.openingHours)}</p>
          </div>
        </div>
      </Container>

      <Container className="mt-12 flex flex-col justify-between gap-3 border-t border-white/10 pt-5 text-[10px] font-semibold uppercase tracking-[0.16em] text-white/30 sm:flex-row">
        <span>© {new Date().getFullYear()} {settings.studioName}</span>
        <span>{tr('Design · Print · Create')}</span>
      </Container>
    </footer>
  );
}

function WhatsAppFab({ settings }: { settings: WebsiteSettings }) {
  const { tr } = useLang();
  return (
    <a
      href={whatsappLink(settings, 'Hello Shrishti Creation Point, I would like to enquire about a design.')}
      target="_blank"
      rel="noreferrer"
      aria-label={tr('Contact on WhatsApp')}
      className="fixed bottom-5 right-5 z-30 flex items-center gap-2 rounded-full bg-[#25d366] px-4 py-3 text-sm font-bold text-white shadow-[0_14px_35px_rgba(37,211,102,0.3)] transition hover:-translate-y-1 sm:bottom-7 sm:right-7"
    >
      <MessageCircle size={19} />
      <span className="hidden sm:inline">{tr('WhatsApp us')}</span>
    </a>
  );
}

export function Layout({ children }: { children: ReactNode }) {
  const { tr } = useLang();
  const { database } = useCatalog();
  const settings = database.settings;
  useDepthMotion();

  return (
    <div className="site-3d min-h-screen overflow-x-hidden bg-[#fbfaf8] text-[#1e2024]">
      <div className="bg-[#1e2024] px-6 py-2.5 text-center text-[11px] font-semibold tracking-wide text-white sm:text-xs">
        <span className="text-[#ffac70]">{tr('Open for creative briefs')}</span>
        <span className="mx-2 text-white/30">•</span>
        {tr('Serving Shujalpur mandi and beyond')}
        <span className="mx-2 text-white/30">•</span>
        <a href={whatsappLink(settings)} target="_blank" rel="noreferrer" className="inline-block py-2 underline underline-offset-4">
          {tr('Chat on WhatsApp')}
        </a>
      </div>

      <Header />
      <main>{children}</main>
      <Footer />
      <WhatsAppFab settings={settings} />
      <ChatAssistant />
      <QuickStartHost />
    </div>
  );
}


/** A cart link that only appears once something is in the cart. */
function CartLink() {
  const { tr } = useLang();
  const lines = useCart();
  if (lines.length === 0) return null;
  return <Link to="/cart" className="whitespace-nowrap rounded-full border border-[#e4ddd4] px-3 py-2 text-xs font-bold" data-testid="header-cart">{tr('Cart ({n})', { n: lines.reduce((n, l) => n + l.quantity, 0) })}</Link>;
}
