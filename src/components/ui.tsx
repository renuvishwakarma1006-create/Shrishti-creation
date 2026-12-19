import { useEffect, useRef, useState } from 'react';
import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from 'react';
import { X } from 'lucide-react';
import { useLang } from '@/lib/i18n';

/** Small set of shared presentational primitives so every page keeps one visual language. */

export function Container({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`mx-auto w-full max-w-[1320px] px-5 sm:px-8 lg:px-10 ${className}`}>{children}</div>;
}

export function Section({ children, className = '', id }: { children: ReactNode; className?: string; id?: string }) {
  return (
    <section id={id} className={`py-16 sm:py-20 lg:py-28 ${className}`}>
      {children}
    </section>
  );
}

export function Eyebrow({ children, light = false }: { children: ReactNode; light?: boolean }) {
  return (
    <p className={`mb-4 flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.22em] ${light ? 'text-[#ffaf70]' : 'text-[#df3453]'}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${light ? 'bg-[#ffaf70]' : 'bg-[#df3453]'}`} />
      {children}
    </p>
  );
}

/** Three-point reminder shown on browsing pages so first-time visitors always know the next step. */
export function StepGuide({ current }: { current?: number }) {
  const { tr } = useLang();
  const steps = ['Choose a service', 'Share your brief', 'Receive a quotation'];
  return (
    <ol className="grid gap-3 sm:grid-cols-3">
      {steps.map((label, index) => {
        const active = current === index + 1;
        return (
          <li
            key={label}
            className={`flex items-center gap-3 rounded-xl border px-4 py-3 text-xs font-semibold ${active ? 'border-[#e42b52]/50 bg-[#fff0e6] text-[#b81f43]' : 'border-[#ebe5de] bg-white text-[#686a70]'}`}
          >
            <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${active ? 'bg-[#e42b52] text-white' : 'bg-[#f5f1eb] text-[#8a8b90]'}`}>{index + 1}</span>
            {tr(label)}
          </li>
        );
      })}
    </ol>
  );
}

export function BrandMark({ compact = false, className = '' }: { compact?: boolean; className?: string }) {
  return (
    <img
      src="/logo.png"
      alt="Shrishti Creation Point"
      className={`w-auto object-contain ${compact ? 'logo-3d h-[80px] sm:h-[108px]' : 'h-32'} ${className}`}
    />
  );
}

type ButtonVariant = 'dark' | 'coral' | 'outline' | 'ghost' | 'whatsapp';

const buttonClasses: Record<ButtonVariant, string> = {
  dark: 'button-dark',
  coral: 'button-coral',
  outline: 'button-outline',
  ghost: 'inline-flex items-center gap-2 rounded-full px-3 py-2 text-xs font-bold text-[#62646b] transition hover:text-[#e42b52]',
  whatsapp: 'editor-send-button',
};

export function Button({
  variant = 'dark',
  className = '',
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant }) {
  return (
    <button type="button" className={`${buttonClasses[variant]} ${className}`} {...rest}>
      {children}
    </button>
  );
}

export function LinkButton({
  href,
  variant = 'dark',
  className = '',
  children,
  external = false,
}: {
  href: string;
  variant?: ButtonVariant;
  className?: string;
  children: ReactNode;
  external?: boolean;
}) {
  return (
    <a
      href={href}
      className={`${buttonClasses[variant]} ${className}`}
      {...(external ? { target: '_blank', rel: 'noreferrer' } : {})}
    >
      {children}
    </a>
  );
}

export function Badge({ children, tone = 'neutral' }: { children: ReactNode; tone?: 'neutral' | 'coral' | 'dark' | 'peach' | 'green' | 'muted' }) {
  const tones: Record<string, string> = {
    neutral: 'bg-[#f5f1eb] text-[#4b4d53]',
    coral: 'bg-[#fff0e6] text-[#df3453]',
    dark: 'bg-[#1e2024] text-white',
    peach: 'bg-[#ffaf70] text-[#1e2024]',
    green: 'bg-[#e7f7ee] text-[#1f8a52]',
    muted: 'bg-[#f1efeb] text-[#8a8b90]',
  };
  return <span className={`inline-flex items-center rounded-full px-3 py-1 text-[10px] font-bold uppercase tracking-[0.14em] ${tones[tone]}`}>{children}</span>;
}

export function Modal({
  open,
  onClose,
  children,
  maxWidth = 'max-w-3xl',
  labelledBy,
}: {
  open: boolean;
  onClose: () => void;
  children: ReactNode;
  maxWidth?: string;
  labelledBy?: string;
}) {
  const { tr } = useLang();
  if (!open) return null;
  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={onClose}>
      <div
        className={`modal-card ${maxWidth}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label={tr('Close')}
          className="absolute right-5 top-5 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-[#1e2024] shadow-sm transition hover:bg-[#1e2024] hover:text-white"
        >
          <X size={17} />
        </button>
        {children}
      </div>
    </div>
  );
}

export function EmptyState({ title, text, action }: { title: string; text: string; action?: ReactNode }) {
  return (
    <div className="rounded-2xl border border-dashed border-[#e2dbd2] bg-white/60 px-6 py-14 text-center">
      <p className="text-sm font-bold text-[#3c3e43]">{title}</p>
      <p className="mx-auto mt-2 max-w-md text-xs leading-6 text-[#8a8b90]">{text}</p>
      {action ? <div className="mt-5 flex justify-center">{action}</div> : null}
    </div>
  );
}

export function StateMessage({ tone = 'info', children }: { tone?: 'info' | 'error' | 'success'; children: ReactNode }) {
  const tones = {
    info: 'border-[#e4ddd4] bg-[#faf8f5] text-[#686a70]',
    error: 'border-[#f3c9d3] bg-[#fff3f5] text-[#b81f43]',
    success: 'border-[#c7e9d5] bg-[#f0fbf4] text-[#1f8a52]',
  };
  return <p className={`rounded-xl border px-4 py-3 text-xs font-semibold leading-5 ${tones[tone]}`}>{children}</p>;
}

export function Spinner({ label = 'Loading…' }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-3 py-12 text-xs font-semibold text-[#8a8b90]">
      <span className="h-5 w-5 animate-spin rounded-full border-2 border-[#e42b52] border-t-transparent" />
      {label}
    </div>
  );
}

/* ------------------------------------------------------------------ form fields */

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="detail-label mb-2 block">{label}</span>
      {children}
      {hint ? <span className="mt-2 block text-[11px] leading-5 text-[#99999e]">{hint}</span> : null}
    </label>
  );
}

const controlClasses =
  'w-full rounded-xl border border-[#e4ddd4] bg-white px-4 py-3 text-sm text-[#1e2024] outline-none transition placeholder:text-[#a9a9ae] focus:border-[#e42b52]';

export function TextInput(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={`${controlClasses} ${props.className ?? ''}`} />;
}

export function TextArea(props: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} className={`${controlClasses} leading-6 ${props.className ?? ''}`} />;
}

export function Select(props: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={`${controlClasses} appearance-none ${props.className ?? ''}`} />;
}


/** Fades children up once they scroll into view. Respects reduced-motion via CSS. */
export function Reveal({ children, delay = 0, className = '' }: { children: ReactNode; delay?: number; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const node = ref.current;
    if (!node || typeof IntersectionObserver === 'undefined') { setShown(true); return; }
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) { setShown(true); io.disconnect(); }
    }, { rootMargin: '0px 0px -8% 0px' });
    io.observe(node);
    return () => io.disconnect();
  }, []);
  return (
    <div ref={ref} style={{ transitionDelay: `${delay}ms` }} className={`reveal ${shown ? 'reveal-in' : ''} ${className}`}>
      {children}
    </div>
  );
}

export type Crumb = { label: string; to?: string };

/** Visible breadcrumb trail; the last item is the current page. Mirrors the BreadcrumbList JSON-LD. */
export function Breadcrumbs({ items }: { items: Crumb[] }) {
  const { tr } = useLang();
  return (
    <nav aria-label={tr('Breadcrumb')} className="text-xs font-semibold text-[#8a8b90]">
      <ol className="flex flex-wrap items-center gap-x-2 gap-y-1">
        {items.map((item, index) => (
          <li key={`${item.label}-${index}`} className="flex items-center gap-2">
            {index > 0 ? <span aria-hidden="true">/</span> : null}
            {item.to && index < items.length - 1 ? (
              <a href={item.to} className="transition hover:text-[#e42b52]">{item.label}</a>
            ) : (
              <span aria-current="page" className="text-[#1e2024]">{item.label}</span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}
