import { lazy, Suspense, useMemo, useRef, useState, type FormEvent } from 'react';
import { Check, MessageCircle, Palette, Share2 } from 'lucide-react';
import { useCatalog, randomId } from '@/lib/store';
import { useTemplates } from '@/lib/templates';
import { BUSINESS_TYPES } from '@/data/businesses';
import { serviceCategoryName } from '@/data/services';
import { mockupDataUri } from '@/lib/mockups';
import { whatsappLink } from '@/lib/whatsapp';
import { uploadDesignFromSource } from '@/lib/designUpload';
import { useLang } from '@/lib/i18n';
import type { Enquiry } from '@/lib/types';
import { Container, Eyebrow, Field, LinkButton, Modal, Section, StateMessage, TextArea, TextInput } from '@/components/ui';

const Scene3D = lazy(() => import('@/components/Scene3D'));

type Design = { id: string; title: string; group: string; image: string; canvaUrl: string; sample: boolean };

/** The studio's own designs (added in admin) come first; until there are any, sample designs fill the shelf, clearly labelled. */
function useDesigns(): { designs: Design[]; sample: boolean } {
  const templates = useTemplates();
  return useMemo(() => {
    if (templates.length) {
      return { sample: false, designs: templates.map((t) => ({ id: t.id, title: t.title, group: serviceCategoryName(t.categoryId) || 'Design', image: t.image || mockupDataUri(t.id + t.title, { kind: 'poster', width: 640, height: 880 }), canvaUrl: t.canvaUrl, sample: false })) };
    }
    const out: Design[] = [];
    BUSINESS_TYPES.forEach((b) => b.graphics.slice(0, 2).forEach((gfx) => {
      out.push({ id: `sample-${b.id}-${out.length}`, title: gfx.title, group: b.name, image: mockupDataUri(`${b.id}:${gfx.title}`, { kind: gfx.kind, palette: b.palette, title: gfx.title, width: 640, height: 880 }), canvaUrl: '', sample: true });
    }));
    return { sample: true, designs: out };
  }, [templates]);
}

export default function DesignGalleryPage() {
  const { tr } = useLang();
  const { database } = useCatalog();
  const { designs, sample } = useDesigns();
  const [group, setGroup] = useState('All');
  const [picked, setPicked] = useState<Design | null>(null);
  const groups = useMemo(() => ['All', ...Array.from(new Set(designs.map((d) => d.group)))], [designs]);
  const shown = group === 'All' ? designs : designs.filter((d) => d.group === group);
  const sceneImages = useMemo(() => designs.slice(0, 5).map((d) => d.image), [designs]);
  const site = typeof window === 'undefined' ? '' : window.location.origin;

  const shareLink = (d: Design) => `https://wa.me/?text=${encodeURIComponent(`${database.settings.studioName}: ${d.title}${d.canvaUrl ? `\n${d.canvaUrl}` : ''}\n${site}/designs`)}`;

  return (
    <>
      <Section className="overflow-hidden pb-4 pt-10 sm:pt-14"><Container className="grid items-center gap-6 lg:grid-cols-[0.9fr_1.1fr]">
        <div>
          <Eyebrow>{tr('Design gallery')}</Eyebrow>
          <h1 className="font-display text-4xl font-semibold leading-[1] tracking-[-0.03em] sm:text-6xl">{tr('Pick a design.')}<br /><em className="font-serif font-normal text-[#e42b52]">{tr('We make it yours.')}</em></h1>
          <p className="mt-5 max-w-md text-sm leading-7 text-[#686a70]">{tr('Browse designs made by the studio. Choose the one you like, send an enquiry with it attached, or pass it on over WhatsApp. No sign-up.')}</p>
        </div>
        <div className="h-[280px] sm:h-[380px]">
          <Suspense fallback={null}><Scene3D images={sceneImages} className="h-full w-full" /></Suspense>
        </div>
      </Container></Section>

      <Section className="py-8"><Container>
        <div className="flex flex-wrap gap-2" role="tablist" aria-label={tr('Design groups')}>
          {groups.map((g) => (
            <button key={g} type="button" role="tab" aria-selected={group === g} data-testid="gallery-filter" onClick={() => setGroup(g)} className={`rounded-full border px-4 py-2 text-xs font-bold transition ${group === g ? 'border-[#e42b52] bg-[#e42b52] text-white' : 'border-[#e4ddd4] bg-white hover:border-[#e42b52]'}`}>{tr(g)}</button>
          ))}
        </div>
        {sample ? <p className="mt-4 text-[11px] text-[#99999e]" data-testid="gallery-sample-note">{tr('Sample designs shown for illustration. The studio adds its own designs here.')}</p> : null}
        <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-4" data-testid="gallery-grid">
          {shown.map((d) => (
            <article key={d.id} className="card-3d overflow-hidden rounded-2xl border border-[#eadfd3] bg-white shadow-[0_18px_40px_-26px_rgba(30,32,36,.45)]" data-testid="gallery-card">
              <img src={d.image} alt={tr(d.title)} loading="lazy" className="aspect-[0.78] w-full object-cover" />
              <div className="p-4">
                <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#99999e]">{tr(d.group)}</p>
                <h3 className="mt-1 text-sm font-bold">{tr(d.title)}</h3>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button type="button" data-testid="pick-design" onClick={() => setPicked(d)} className="button-coral rounded-full px-4 py-2 text-xs font-bold text-white">{tr('Pick this design')}</button>
                  <a href={shareLink(d)} target="_blank" rel="noreferrer" aria-label={tr('Share {name} on WhatsApp', { name: tr(d.title) })} data-testid="share-design" className="inline-flex items-center gap-1 rounded-full border border-[#e4ddd4] px-3 py-2 text-xs font-bold hover:border-[#25a244]"><Share2 size={13} /> {tr('WhatsApp')}</a>
                </div>
              </div>
            </article>
          ))}
        </div>
        {!shown.length ? <p className="mt-8 text-sm text-[#686a70]">{tr('No designs in this group yet.')}</p> : null}
        <p className="mt-10 flex items-center gap-2 text-xs text-[#686a70]"><Palette size={14} className="text-[#e42b52]" /> {tr('Want something that is not here?')} <LinkButton variant="outline" href="/quote">{tr('Describe your own design')}</LinkButton></p>
      </Container></Section>

      <PickModal design={picked} onClose={() => setPicked(null)} />
    </>
  );
}

function PickModal({ design, onClose }: { design: Design | null; onClose: () => void }) {
  const { tr } = useLang();
  const { database, submitEnquiry } = useCatalog();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [notes, setNotes] = useState('');
  const [website, setWebsite] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const busyRef = useRef(false);
  const close = () => { setDone(false); setError(''); onClose(); };
  if (!design) return null;
  const waText = `Hello ${database.settings.studioName}, I picked this design: ${design.title}${design.canvaUrl ? `\n${design.canvaUrl}` : ''}${name.trim() ? `\nName: ${name.trim()}` : ''}`;

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (busyRef.current) return;
    setError('');
    if (!name.trim()) return setError(tr('Please tell us your name.'));
    if (!/^[+]?[0-9 ]{10,16}$/.test(phone.trim())) return setError(tr('Please enter a phone number with 10 to 15 digits.'));
    busyRef.current = true; setBusy(true);
    const enquiry: Enquiry = {
      id: randomId(), createdAt: new Date().toISOString(), projectId: null, shareToken: null,
      customerName: name.trim(), customerPhone: phone.trim(), productId: 'custom',
      productName: design.title, templateName: 'Gallery design', quantity: '', printOptions: [],
      notes: `[Picked design: ${design.title}${design.sample ? ' (sample)' : ''}] ${notes.trim()}`.trim(), previewUrl: design.canvaUrl, productImage: design.image.startsWith('https://') ? design.image : design.image.startsWith('/') && !design.image.startsWith('//') ? `${window.location.origin}${design.image}` : '', productDetails: `${design.group} design${design.sample ? ' (sample picture)' : ''}`, channel: 'whatsapp', status: 'new',
    };
    try {
      // A design picture that only exists inside the page (a data: address, e.g. a sample) cannot be linked, so it is
      // uploaded: the studio then sees the exact design that was picked. If the upload fails the enquiry is still sent.
      if (!enquiry.productImage && design.image.startsWith('data:')) {
        try { enquiry.designFile = await uploadDesignFromSource(design.image, website); } catch { /* the enquiry matters more than the picture */ }
      }
      await submitEnquiry(enquiry, website); setDone(true);
    }
    catch (e) { setError(e instanceof Error ? e.message : tr('We could not send your request. Please try again.')); }
    finally { busyRef.current = false; setBusy(false); }
  };

  return (
    <Modal open onClose={close} maxWidth="max-w-2xl" labelledBy="pick-title">
      <div className="grid gap-0 sm:grid-cols-[0.8fr_1.2fr]" data-testid="pick-modal">
        <img src={design.image} alt={tr(design.title)} className="h-full max-h-[420px] w-full bg-[#f5f1eb] object-cover" />
        <div className="p-6 sm:p-8">
          {done ? (
            <div data-testid="pick-done" className="text-center">
              <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#e8f7ee] text-[#1c8a4a]"><Check size={22} /></span>
              <h2 className="mt-4 font-display text-2xl font-semibold">{tr('Request received.')}</h2>
              <p className="mt-2 text-sm text-[#686a70]">{tr('The studio will send you a personal quotation for “{name}”.', { name: tr(design.title) })}</p>
              <div className="mt-5 flex justify-center"><LinkButton variant="whatsapp" href={whatsappLink(database.settings, waText)} external><MessageCircle size={16} /> {tr('Send on WhatsApp')}</LinkButton></div>
            </div>
          ) : (
            <form onSubmit={onSubmit} noValidate className="space-y-4">
              <div>
                <h2 id="pick-title" className="font-display text-2xl font-semibold tracking-[-0.02em]">{tr(design.title)}</h2>
                <p className="mt-1 text-xs text-[#686a70]">{tr('We send this design with your enquiry. Nothing is printed or charged before you approve a quotation.')}</p>
              </div>
              <Field label={tr('Your name')}><TextInput value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" /></Field>
              <Field label={tr('Phone (WhatsApp)')}><TextInput value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" autoComplete="tel" placeholder={tr('10 to 15 digits')} /></Field>
              <Field label={tr('What should we change? (optional)')}><TextArea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder={tr('Names, dates, colours, quantity...')} /></Field>
              <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" value={website} onChange={(e) => setWebsite(e.target.value)} className="absolute -left-[9999px] h-0 w-0 opacity-0" />
              {error ? <StateMessage tone="error">{error}</StateMessage> : null}
              <button type="submit" disabled={busy} className="button-coral w-full justify-center rounded-full px-5 py-3 text-sm font-bold text-white disabled:opacity-60">{busy ? tr('Sending…') : tr('Send enquiry with this design')}</button>
            </form>
          )}
        </div>
      </div>
    </Modal>
  );
}
