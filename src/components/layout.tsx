import { useAuth } from '@/lib/auth';
import { useDepthMotion } from '@/components/Motion3D';
import { useEffect, useState, type ReactNode } from 'react';
import { ArrowUpRight, Film, Home, Images, Info, Instagram, Layers, Mail, MapPin, Menu, MessageCircle, PenTool, Phone, Sparkles, UserRound, X } from 'lucide-react';
import { Link, useRouter } from '@/lib/router';
import { useCatalog } from '@/lib/store';
import { navigation } from '@/data/site';
import { mailLink, telLink, whatsappLink } from '@/lib/whatsapp';
import { BrandMark, Container } from '@/components/ui';
import type { WebsiteSettings } from '@/lib/types';

/** One shell for every page: promo bar, sticky header, page content, footer and WhatsApp button. */

const navIcons: Record<string, typeof Home> = {
  '/': Home,
  '/products': Layers,
  '/categories': Sparkles,
  '/templates': PenTool,
  '/template-library': PenTool,
  '/video-studio': Film,
  '/portfolio': Images,
  '/about': Info,
  '/contact': Phone,
};

function Header() {
  const { database } = useCatalog();
  const auth = useAuth();
  const settings = database.settings;
  const [open, setOpen] = useState(false);
  const { path } = useRouter();

  useEffect(() => {
    setOpen(false);
  }, [path]);

  return (
    <header className="sticky top-0 z-40 border-b border-[#ebe7e1]/80 bg-[#fbfaf8]/90 backdrop-blur-xl">
      <div className="mx-auto flex max-w-[1320px] items-center justify-between px-5 py-2 sm:px-8 lg:px-10">
        <Link to="/" aria-label="Go to home">
          <BrandMark compact />
        </Link>

        <nav className="hidden items-center gap-6 lg:flex" aria-label="Primary">
          {navigation.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className="nav-link"
              activeClassName="text-[#e42b52]"
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="hidden items-center gap-3 sm:flex">
          <Link to="/templates" className="button-coral px-5 py-3">
            <Sparkles size={15} /> Start designing
          </Link>
          <a
            href={whatsappLink(settings, 'Hello Shrishti Creation Point, I would like to start a design project.')}
            target="_blank"
            rel="noreferrer"
            aria-label="Chat on WhatsApp"
            title="Chat on WhatsApp"
            className="flex h-11 w-11 items-center justify-center rounded-full bg-[#25d366] text-white shadow-[0_10px_22px_rgba(37,211,102,0.25)] transition hover:-translate-y-0.5"
          >
            <MessageCircle size={19} />
          </a>
          {auth.available ? (
            auth.user ? (
              <Link to="/account" className="flex items-center gap-2 rounded-full border border-[#e4ddd4] bg-white py-1.5 pl-1.5 pr-4 text-xs font-bold text-[#1e2024] transition hover:border-[#e42b52]">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#1e2024] text-white"><UserRound size={15} /></span>
                {auth.displayName.split(' ')[0] || 'Account'}
              </Link>
            ) : (
              <Link to="/login" className="text-xs font-bold text-[#1e2024] transition hover:text-[#e42b52]">Log in</Link>
            )
          ) : null}
          <Link to="/admin" className="text-xs font-bold text-[#5d616a] transition hover:text-[#e42b52]">
            Studio login
          </Link>
        </div>

        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          className="rounded-xl border border-[#e8e1d9] p-2.5 lg:hidden"
          aria-label="Toggle menu"
          aria-expanded={open}
        >
          {open ? <X size={20} /> : <Menu size={20} />}
        </button>
      </div>

      {open ? (
        <div className="border-t border-[#ebe7e1] bg-[#fbfaf8] px-5 py-5 lg:hidden">
          <Link to="/templates" className="button-coral w-full justify-center">
            <Sparkles size={15} /> Start designing
          </Link>
          <p className="mt-3 text-center text-[11px] font-semibold text-[#99999e]">
            New here? Pick a template and make it yours — no login needed.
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
                  {item.label}
                </Link>
              );
            })}
          </div>

          <div className="mt-5 flex flex-col gap-3 border-t border-[#ebe7e1] pt-5">
            <a href={whatsappLink(settings, 'Hello Shrishti Creation Point, I would like to start a design project.')} target="_blank" rel="noreferrer" className="button-dark justify-center">
              <MessageCircle size={15} /> Chat on WhatsApp
            </a>
            {auth.available ? (
              auth.user ? (
                <Link to="/account" className="button-outline justify-center"><UserRound size={15} /> My account</Link>
              ) : (
                <div className="grid grid-cols-2 gap-3">
                  <Link to="/login" className="button-outline justify-center">Log in</Link>
                  <Link to="/signup" className="button-dark justify-center">Sign up</Link>
                </div>
              )
            ) : null}
            <Link to="/admin" className="text-center text-xs font-bold text-[#5d616a]">
              Studio login
            </Link>
          </div>
        </div>
      ) : null}
    </header>
  );
}

function Footer() {
  const { database } = useCatalog();
  const settings = database.settings;

  const explore = navigation.slice(0, 5);
  const support = [
    { label: 'Frequently asked questions', to: '/faq' },
    { label: 'Privacy policy', to: '/privacy' },
    { label: 'Terms & conditions', to: '/terms' },
    { label: 'Contact the studio', to: '/contact' },
  ];

  return (
    <footer className="bg-[#1e2024] px-5 py-16 text-white sm:px-8 lg:px-10">
      <Container className="grid gap-12 md:grid-cols-2 lg:grid-cols-[1.15fr_0.8fr_0.8fr_0.9fr]">
        <div>
          <span className="inline-flex rounded-2xl bg-white p-3"><BrandMark /></span>
          <p className="mt-6 max-w-xs text-sm leading-6 text-white/50">
            All design &amp; printing solutions for people, brands and celebrations in Shujalpur mandi.
          </p>
          <a href={whatsappLink(settings, 'Hello Shrishti Creation Point, I have a design requirement.')} target="_blank" rel="noreferrer" className="mt-6 inline-flex items-center gap-2 text-sm font-bold text-[#ffaf70]">
            Talk to the studio <ArrowUpRight size={15} />
          </a>
        </div>

        <div>
          <p className="footer-heading">Explore</p>
          <div className="mt-5 space-y-3 text-sm text-white/55">
            {explore.map((item) => (
              <Link key={item.to} to={item.to} className="block transition hover:text-white">
                {item.label}
              </Link>
            ))}
          </div>
        </div>

        <div>
          <p className="footer-heading">Support</p>
          <div className="mt-5 space-y-3 text-sm text-white/55">
            {support.map((item) => (
              <Link key={item.to} to={item.to} className="block transition hover:text-white">
                {item.label}
              </Link>
            ))}
          </div>
        </div>

        <div>
          <p className="footer-heading">Contact</p>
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
              {settings.addressLine1},<br />
              {settings.addressLine2}
            </span>
            <a href={settings.instagramUrl} target="_blank" rel="noreferrer" className="flex items-center gap-2 transition hover:text-white">
              <Instagram size={16} />
              {settings.instagramHandle}
            </a>
            <p className="pt-2 text-xs leading-5 text-white/35">{settings.openingHours}</p>
          </div>
        </div>
      </Container>

      <Container className="mt-12 flex flex-col justify-between gap-3 border-t border-white/10 pt-5 text-[10px] font-semibold uppercase tracking-[0.16em] text-white/30 sm:flex-row">
        <span>© {new Date().getFullYear()} {settings.studioName}</span>
        <span>Design · Print · Create</span>
      </Container>
    </footer>
  );
}

function WhatsAppFab({ settings }: { settings: WebsiteSettings }) {
  return (
    <a
      href={whatsappLink(settings, 'Hello Shrishti Creation Point, I would like to enquire about a design.')}
      target="_blank"
      rel="noreferrer"
      aria-label="Contact on WhatsApp"
      className="fixed bottom-5 right-5 z-30 flex items-center gap-2 rounded-full bg-[#25d366] px-4 py-3 text-sm font-bold text-white shadow-[0_14px_35px_rgba(37,211,102,0.3)] transition hover:-translate-y-1 sm:bottom-7 sm:right-7"
    >
      <MessageCircle size={19} />
      <span className="hidden sm:inline">WhatsApp us</span>
    </a>
  );
}

export function Layout({ children }: { children: ReactNode }) {
  const { database } = useCatalog();
  const settings = database.settings;
  useDepthMotion();

  return (
    <div className="site-3d min-h-screen overflow-x-hidden bg-[#fbfaf8] text-[#1e2024]">
      <div className="bg-[#1e2024] px-6 py-2.5 text-center text-[11px] font-semibold tracking-wide text-white sm:text-xs">
        <span className="text-[#ffac70]">Open for creative briefs</span>
        <span className="mx-2 text-white/30">•</span>
        Serving Shujalpur mandi and beyond
        <span className="mx-2 text-white/30">•</span>
        <a href={whatsappLink(settings)} target="_blank" rel="noreferrer" className="underline underline-offset-4">
          Chat on WhatsApp
        </a>
      </div>

      <Header />
      <main>{children}</main>
      <Footer />
      <WhatsAppFab settings={settings} />
    </div>
  );
}
