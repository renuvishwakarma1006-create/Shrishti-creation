import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Check, MessageCircle, Sparkles } from 'lucide-react';
import { useCatalog, randomId } from '@/lib/store';
import { useServices } from '@/lib/services';
import { useLang } from '@/lib/i18n';
import { SERVICES } from '@/data/services';
import { englishTitle } from '@/data/hindiCatalogue';
import { whatsappLink } from '@/lib/whatsapp';
import type { Enquiry } from '@/lib/types';
import { Field, LinkButton, Modal, Select, StateMessage, TextArea, TextInput } from '@/components/ui';

/** One-step start for any job: pick what you need, say who you are and what you want, send. No account, no extra pages. */
const OPEN_EVENT = 'shrishti-quick-start';
export const openQuickStart = (serviceId?: string) => window.dispatchEvent(new CustomEvent(OPEN_EVENT, { detail: serviceId ?? '' }));

export function QuickStartForm({ initialServiceId = '', compact = false }: { initialServiceId?: string; compact?: boolean }) {
  const { tr } = useLang();
  const { categories, services } = useServices();
  const { database, submitEnquiry } = useCatalog();
  const [serviceId, setServiceId] = useState(initialServiceId || services[0]?.id || '');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [notes, setNotes] = useState('');
  const [website, setWebsite] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const busyRef = useRef(false);
  const service = services.find((s) => s.id === serviceId) ?? services[0];
  const subject = englishTitle(service, SERVICES) ?? 'Custom design';

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (busyRef.current) return;
    setError('');
    if (!name.trim()) return setError(tr('Please tell us your name.'));
    if (!/^[+]?[0-9 ]{10,16}$/.test(phone.trim())) return setError(tr('Please enter a phone number with 10 to 15 digits.'));
    if (!notes.trim()) return setError(tr('Please tell us a little about what you need.'));
    busyRef.current = true; setBusy(true);
    const enquiry: Enquiry = {
      id: randomId(), createdAt: new Date().toISOString(), projectId: null, shareToken: null,
      customerName: name.trim(), customerPhone: phone.trim(), productId: service?.id ?? 'custom',
      productName: subject, templateName: 'Quick start', quantity: '', printOptions: [], notes: notes.trim(), previewUrl: '', channel: 'whatsapp', status: 'new',
    };
    try { await submitEnquiry(enquiry, website); setDone(true); }
    catch (e) { setError(e instanceof Error ? e.message : tr('We could not send your request. Please try again.')); }
    finally { busyRef.current = false; setBusy(false); }
  };

  if (done) {
    return (
      <div className="text-center" data-testid="quick-start-done">
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#e8f7ee] text-[#1c8a4a]"><Check size={22} /></span>
        <h3 className="mt-4 font-display text-2xl font-semibold tracking-[-0.02em]">{tr('Request received.')}</h3>
        <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-[#686a70]">{tr('The studio will review it and send you a personal quotation. You can also message us directly on WhatsApp.')}</p>
        <div className="mt-5 flex justify-center"><LinkButton variant="whatsapp" href={whatsappLink(database.settings, `Hello ${database.settings.studioName}, I just sent a request for: ${subject}`)} external><MessageCircle size={16} /> {tr('Continue on WhatsApp')}</LinkButton></div>
      </div>
    );
  }
  return (
    <form onSubmit={onSubmit} className="space-y-4" aria-label={tr('Quick start')} data-testid="quick-start-form">
      <Field label={tr('What do you need?')}>
        <Select value={serviceId} onChange={(e) => setServiceId(e.target.value)}>
          {categories.map((c) => <optgroup key={c.id} label={c.name}>{services.filter((s) => s.categoryId === c.id).map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}</optgroup>)}
        </Select>
      </Field>
      <div className={`grid gap-4 ${compact ? '' : 'sm:grid-cols-2'}`}>
        <Field label={tr('Your name')}><TextInput value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" maxLength={80} /></Field>
        <Field label={tr('Phone (WhatsApp)')}><TextInput value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" autoComplete="tel" placeholder={tr('10 to 15 digits')} /></Field>
      </div>
      <Field label={tr('Short brief')}><TextArea rows={compact ? 3 : 4} value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={2000} placeholder={tr('Names, dates, colours, quantity, deadline…')} /></Field>
      <input type="text" tabIndex={-1} autoComplete="off" aria-hidden="true" value={website} onChange={(e) => setWebsite(e.target.value)} className="absolute -left-[9999px] h-0 w-0 opacity-0" name="website" />
      {error ? <StateMessage tone="error">{error}</StateMessage> : null}
      <button type="submit" className="button-coral w-full justify-center" disabled={busy}><Sparkles size={15} /> {busy ? tr('Sending…') : tr('Send request')}</button>
      <p className="text-center text-[11px] text-[#99999e]">{tr('Need size, quantity or a design link?')} <a href={`/quote?service=${encodeURIComponent(service?.id ?? '')}`} className="font-bold text-[#e42b52]">{tr('Open the full enquiry form')}</a></p>
    </form>
  );
}

/** Mounted once in the layout: any "Start Your Design" button opens it with `openQuickStart()`. */
export function QuickStartHost() {
  const { tr } = useLang();
  const [open, setOpen] = useState(false);
  const [serviceId, setServiceId] = useState('');
  useEffect(() => {
    const on = (event: Event) => { setServiceId(String((event as CustomEvent).detail ?? '')); setOpen(true); };
    window.addEventListener(OPEN_EVENT, on);
    return () => window.removeEventListener(OPEN_EVENT, on);
  }, []);
  return (
    <Modal open={open} onClose={() => setOpen(false)} maxWidth="max-w-lg" labelledBy="quick-start-title">
      <div className="p-7 sm:p-8" data-testid="quick-start-modal">
        <h2 id="quick-start-title" className="pr-10 font-display text-2xl font-semibold tracking-[-0.02em]">{tr('Start in one step')}</h2>
        <p className="mt-2 mb-5 text-sm leading-6 text-[#686a70]">{tr('Tell us what you need. We reply with a personal quotation; nothing is printed or charged before you approve it.')}</p>
        <QuickStartForm key={String(open)} initialServiceId={serviceId} compact />
      </div>
    </Modal>
  );
}
