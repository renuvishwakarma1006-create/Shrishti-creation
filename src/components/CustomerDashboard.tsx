import { useCallback, useEffect, useState } from 'react';
import { ArrowUpRight, Check, Link2, Loader2, MessageCircle, Palette, Unplug } from 'lucide-react';
import { Link, useRouter } from '@/lib/router';
import { supabase } from '@/lib/supabase';
import { useServices } from '@/lib/services';
import { useAuth } from '@/lib/auth';
import { useCatalog } from '@/lib/store';
import { whatsappLink } from '@/lib/whatsapp';
import { canvaApi, canvaIntent, lastDesign, CALLBACK_PATH, CanvaCallError, type CanvaDesignInfo, type CanvaStatus } from '@/lib/canva';
import { findPayable, payForQuotation, PayError, type Payable } from '@/lib/payments';
import { Badge, Button, Field, Select, StateMessage, TextInput } from '@/components/ui';

/** Customer dashboard sections: Canva connection and design records, orders, enquiries. Nothing here pretends Canva editing happens on Shrishti. */

type Load<T> = { state: 'loading' } | { state: 'ready'; rows: T[] } | { state: 'pending' } | { state: 'error'; message: string };

function useOwnRows<T>(table: 'enquiries', columns: string): Load<T> {
  const [load, setLoad] = useState<Load<T>>({ state: 'loading' });
  useEffect(() => {
    let live = true;
    if (!supabase) { setLoad({ state: 'pending' }); return; }
    void supabase.from(table).select(columns).order('created_at', { ascending: false }).limit(25).then(({ data, error }) => {
      if (!live) return;
      if (error) setLoad(/relation|does not exist|schema cache|column/i.test(error.message) ? { state: 'pending' } : { state: 'error', message: 'We could not load this right now.' });
      else setLoad({ state: 'ready', rows: (data ?? []) as unknown as T[] });
    });
    return () => { live = false; };
  }, [table, columns]);
  return load;
}

const card = 'rounded-[1.5rem] border border-[#ebe5de] bg-white p-6';

function Pending({ what }: { what: string }) {
  return <p className="rounded-xl bg-[#faf8f5] p-4 text-sm leading-6 text-[#686a70]"><Badge tone="muted">Setup pending</Badge> <span className="ml-2">{what} will appear here once the studio finishes enabling this feature. Your enquiries are still received normally.</span></p>;
}

export function whatsappMessage(studioName: string, d: { title?: string; serviceId?: string; viewUrl?: string; fileUrl?: string }): string {
  const link = `${d.fileUrl ? ` Design file (opens for about 24 hours): ${d.fileUrl}` : ''}${d.viewUrl ? ` Design link: ${d.viewUrl}` : ''}`;
  return `Hello ${studioName}, I have finished my design${d.title ? ` "${d.title}"` : ''} in Canva${d.serviceId ? ` for ${d.serviceId.replace(/-/g, ' ')}` : ''}.${link} Please check it and tell me the next step.`;
}

export function CanvaPanel({ presetServiceId }: { presetServiceId?: string }) {
  const { services } = useServices();
  const [status, setStatus] = useState<CanvaStatus | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const [designs, setDesigns] = useState<CanvaDesignInfo[] | null>(null);
  const [serviceId, setServiceId] = useState(presetServiceId ?? '');
  const [title, setTitle] = useState('');
  const [exportMsg, setExportMsg] = useState('');
  const { database } = useCatalog();
  const settings = database.settings;
  const canvaServices = services.filter((s) => s.canva);
  const messageOf = (e: unknown) => (e instanceof CanvaCallError ? e.message : 'Something went wrong. Please try again.');

  const refresh = useCallback(async () => {
    setError('');
    try { setStatus(await canvaApi.status()); }
    catch (e) { setStatus({ configured: false, connected: false }); setError(e instanceof CanvaCallError && e.code === 'not-deployed' ? '' : messageOf(e)); }
  }, []);
  useEffect(() => { void refresh(); }, [refresh]);
  useEffect(() => { if (!serviceId && canvaServices[0]) setServiceId(presetServiceId ?? canvaServices[0].id); }, [canvaServices, serviceId, presetServiceId]);

  const loadDesigns = useCallback(async () => {
    setBusy('list'); setError('');
    try { setDesigns((await canvaApi.listDesigns()).designs); } catch (e) { setError(messageOf(e)); if (e instanceof CanvaCallError && e.code === 'reconnect-required') void refresh(); }
    setBusy('');
  }, [refresh]);
  useEffect(() => { if (status?.connected) void loadDesigns(); }, [status?.connected, loadDesigns]);

  const connect = async () => {
    setBusy('connect'); setError('');
    try { const { authorizeUrl } = await canvaApi.start(); window.location.assign(authorizeUrl); } catch (e) { setError(messageOf(e)); setBusy(''); }
  };
  const disconnect = async () => {
    setBusy('disconnect'); setError('');
    try { await canvaApi.disconnect(); setDesigns(null); await refresh(); } catch (e) { setError(messageOf(e)); }
    setBusy('');
  };
  const create = async () => {
    const service = services.find((s) => s.id === serviceId);
    if (!service?.canva) return;
    setBusy('create'); setError('');
    try {
      const { design } = await canvaApi.createDesign({ title: title.trim() || service.title, serviceId: service.id, spec: service.canva });
      lastDesign.set(design); window.open(design.editUrl, '_blank', 'noopener');
      setTitle(''); await loadDesigns();
    } catch (e) { setError(messageOf(e)); }
    setBusy('');
  };
  const open = async (d: CanvaDesignInfo) => {
    setBusy(`open-${d.canvaDesignId}`); setError('');
    try { const { design } = await canvaApi.getDesign(d.canvaDesignId); lastDesign.set(design); window.open(design.editUrl || design.viewUrl, '_blank', 'noopener'); } catch (e) { setError(messageOf(e)); }
    setBusy('');
  };
  const save = async (d: CanvaDesignInfo) => {
    setBusy(`save-${d.canvaDesignId}`); setError('');
    try { await canvaApi.saveDesign({ canvaDesignId: d.canvaDesignId }); await loadDesigns(); } catch (e) { setError(messageOf(e)); }
    setBusy('');
  };
  const exportDesign = async (d: CanvaDesignInfo, format: 'pdf' | 'png') => {
    setBusy(`export-${d.canvaDesignId}`); setError(''); setExportMsg('');
    try {
      if (!d.saved) await canvaApi.saveDesign({ canvaDesignId: d.canvaDesignId });
      const { jobId } = await canvaApi.exportStart(d.canvaDesignId, format);
      for (let i = 0; i < 20; i++) {
        await new Promise((r) => setTimeout(r, 1500));
        const s = await canvaApi.exportStatus(jobId, d.canvaDesignId);
        if (s.status === 'success' && s.urls[0]) { setExportMsg(`Export ready: ${s.urls[0]}`); await loadDesigns(); break; }
        if (s.status === 'failed') throw new CanvaCallError('Canva could not export this design.', 'export-failed');
      }
    } catch (e) { setError(messageOf(e)); }
    setBusy('');
  };

  return (
    <section className={card} aria-labelledby="canva-heading" data-testid="canva-panel">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="canva-heading" className="flex items-center gap-2 font-display text-lg font-semibold"><Palette size={18} className="text-[#e42b52]" /> Canva</h2>
        {status ? (status.configured ? <Badge tone={status.connected ? 'green' : 'neutral'}>{status.connected ? `Connected${status.displayName ? ` as ${status.displayName}` : ''}` : 'Not connected'}</Badge> : <Badge tone="muted">Setup pending</Badge>) : <Loader2 className="animate-spin" size={16} />}
      </div>
      <p className="mt-3 text-sm leading-6 text-[#686a70]">Design in Canva, then bring the link back to us. Editing opens in Canva itself; Shrishti keeps the link and your order.</p>
      {error ? <div className="mt-4" role="alert"><StateMessage tone="error">{error}</StateMessage></div> : null}

      {status && !status.configured ? (
        <div className="mt-4 rounded-xl bg-[#faf8f5] p-4 text-sm leading-6 text-[#686a70]" data-testid="canva-pending">
          <p className="font-bold text-[#1e2024]">The Canva connection is not switched on yet.</p>
          <p className="mt-1">The studio is still completing its Canva setup, so connecting is not possible today. You can still design in Canva on your own and paste the share link in a <Link to="/quote" className="font-bold text-[#e42b52] underline">quote request</Link>.</p>
        </div>
      ) : null}

      {status?.configured && !status.connected ? (
        <div className="mt-4"><Button variant="coral" onClick={() => void connect()} disabled={busy === 'connect'}><Link2 size={15} /> {busy === 'connect' ? 'Opening Canva…' : 'Connect my Canva account'}</Button>
          <p className="mt-2 text-[11px] text-[#99999e]">You will sign in on Canva and approve access. We never see your Canva password. You can disconnect at any time.</p></div>
      ) : null}

      {status?.connected ? (
        <div className="mt-5 space-y-5">
          <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
            <Field label="Service"><Select value={serviceId} onChange={(e) => setServiceId(e.target.value)} aria-label="Service for the new Canva design">{canvaServices.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}</Select></Field>
            <Field label="Design name (optional)"><TextInput value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} /></Field>
            <Button variant="coral" onClick={() => void create()} disabled={busy === 'create' || !serviceId}>{busy === 'create' ? 'Creating…' : 'New design in Canva'}</Button>
          </div>
          {exportMsg ? <StateMessage tone="success">{exportMsg}</StateMessage> : null}
          <div>
            <p className="detail-label">Your Canva designs {busy === 'list' ? '…' : ''}</p>
            {designs && designs.length === 0 ? <p className="mt-2 text-sm text-[#686a70]">No designs yet. Create one above.</p> : null}
            <ul className="mt-3 divide-y divide-[#f0ebe4]">
              {(designs ?? []).map((d) => (
                <li key={d.canvaDesignId} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div className="min-w-0"><p className="truncate text-sm font-bold">{d.title || 'Untitled design'}</p>{d.saved ? <span className="text-[11px] text-[#1c8a4a]"><Check size={11} className="inline" /> Saved to Shrishti</span> : null}</div>
                  <div className="flex flex-wrap gap-2 text-xs">
                    <Button variant="outline" onClick={() => void open(d)} disabled={busy === `open-${d.canvaDesignId}`}>Open in Canva <ArrowUpRight size={13} /></Button>
                    {!d.saved ? <Button variant="outline" onClick={() => void save(d)}>Save link</Button> : null}
                    <Button variant="outline" onClick={() => void exportDesign(d, 'pdf')} disabled={busy === `export-${d.canvaDesignId}`}>Export PDF</Button>
                    <a href={whatsappLink(settings, whatsappMessage(settings.studioName, d))} target="_blank" rel="noreferrer" className="button-outline !px-4 !py-2 text-xs" data-testid="design-whatsapp"><MessageCircle size={13} /> Send on WhatsApp</a>
                    <Link to={`/quote?link=${encodeURIComponent(d.viewUrl || d.editUrl)}`} className="button-dark !px-4 !py-2 text-xs">Send for printing</Link>
                  </div>
                </li>
              ))}
            </ul>
          </div>
          <Button variant="ghost" onClick={() => void disconnect()} disabled={busy === 'disconnect'}><Unplug size={14} /> Disconnect Canva</Button>
        </div>
      ) : null}
    </section>
  );
}

type EnquiryRow = { id: string; product_name: string; status: string; created_at: string; quantity: string };
const ENQ_LABEL: Record<string, string> = { new: 'Received', review: 'Under review', quoted: 'Quoted', closed: 'Closed' };
const fmt = (iso: string) => new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

export function EnquiriesPanel() {
  const load = useOwnRows<EnquiryRow>('enquiries', 'id, product_name, status, quantity, created_at');
  return (
    <section className={card} aria-labelledby="enq-heading" data-testid="enquiries-panel">
      <h2 id="enq-heading" className="font-display text-lg font-semibold">Your enquiries</h2>
      <div className="mt-3">
        {load.state === 'loading' ? <Loader2 className="animate-spin" size={16} /> : null}
        {load.state === 'pending' ? <Pending what="Your enquiries and their status" /> : null}
        {load.state === 'error' ? <StateMessage tone="error">{load.message}</StateMessage> : null}
        {load.state === 'ready' && load.rows.length === 0 ? <p className="text-sm text-[#686a70]">No enquiries linked to this account yet. <Link to="/quote" className="font-bold text-[#e42b52]">Request a quote</Link></p> : null}
        {load.state === 'ready' ? <ul className="divide-y divide-[#f0ebe4]">{load.rows.map((o) => <li key={o.id} className="flex items-center justify-between gap-3 py-3 text-sm"><span><b>{o.product_name || 'Enquiry'}</b><span className="block text-[11px] text-[#99999e]">{fmt(o.created_at)}</span></span><Badge tone="neutral">{ENQ_LABEL[o.status] ?? o.status}</Badge></li>)}</ul> : null}
      </div>
    </section>
  );
}

/** Where Canva's "return" button brings the customer after editing: one tap sends the design to the studio on WhatsApp. */
export function CanvaDonePage() {
  const { database } = useCatalog();
  const { query } = useRouter();
  const { user } = useAuth();
  const settings = database.settings;
  const design = lastDesign.get();
  const stay = query.get('stay') === '1';
  const [seconds, setSeconds] = useState(1);
  const [cancelled, setCancelled] = useState(false);
  // payable: undefined while checking; null when nothing needs paying (customer goes straight to WhatsApp for a price).
  const [payable, setPayable] = useState<Payable | null | undefined>(undefined);
  const [paid, setPaid] = useState(false);
  const [paying, setPaying] = useState(false);
  const [note, setNote] = useState('');
  useEffect(() => { let live = true; void findPayable().then((p) => { if (live) setPayable(p); }).catch(() => { if (live) setPayable(null); }); return () => { live = false; }; }, []);
  // The studio cannot open a customer's private Canva link, so the finished design is exported as an image and its download link goes in the message.
  const [fileUrl, setFileUrl] = useState('');
  const [exported, setExported] = useState(!design?.designId);
  useEffect(() => {
    const id = design?.designId;
    if (!id) return;
    let live = true;
    void (async () => {
      try {
        const { jobId } = await canvaApi.exportStart(id, 'png');
        for (let i = 0; i < 10 && live; i++) {
          const r = await canvaApi.exportStatus(jobId, id);
          if (r.status === 'success' && r.urls?.[0]) { if (live) setFileUrl(r.urls[0]); break; }
          if (r.status === 'failed') break;
          await new Promise((res) => setTimeout(res, 1500));
        }
      } catch { /* the Canva link is used instead */ }
      if (live) setExported(true);
    })();
    return () => { live = false; };
  }, [design?.designId]);
  const base = whatsappMessage(settings.studioName, { ...(design ?? {}), fileUrl });
  const href = whatsappLink(settings, paid && payable ? `${base} I have paid Rs ${payable.totalRupees} online for "${payable.title}".` : base);
  const waiting = payable === undefined || !exported || (payable !== null && !paid);
  // Customers arrive here from Canva's return button. With nothing to pay (or once paid) WhatsApp opens on its own with the message ready.
  useEffect(() => {
    if (stay || cancelled || waiting) return;
    if (seconds <= 0) { window.location.assign(href); return; }
    const t = window.setTimeout(() => setSeconds((n) => n - 1), 1000);
    return () => window.clearTimeout(t);
  }, [seconds, stay, cancelled, waiting, href]);
  const pay = async () => {
    if (!payable) return;
    setPaying(true); setNote('');
    try {
      const result = await payForQuotation(payable.quotationId, { email: user?.email ?? '' });
      if (result === 'paid') setPaid(true);
      else if (result === 'pending') setNote('Your payment is being confirmed. You can open WhatsApp now and tell us you paid; we will check it.');
    } catch (e) { setNote(e instanceof PayError ? e.message : 'Something went wrong. Please try again.'); }
    setPaying(false);
  };
  const showPay = payable !== null && payable !== undefined && !paid;
  return (
    <div className="mx-auto max-w-md px-6 py-24 text-center" data-testid="canva-done">
      <Check className="mx-auto text-[#1c8a4a]" size={32} />
      <h1 className="mt-4 font-display text-2xl font-semibold">{paid ? 'Payment received' : 'Design finished in Canva'}</h1>
      {showPay ? (
        <div data-testid="done-pay">
          <p className="mt-3 text-sm leading-6 text-[#686a70]">Pay for <b>{payable.title}</b> to start printing. After paying, WhatsApp opens so you can talk to {settings.studioName}.</p>
          <Button variant="dark" onClick={() => void pay()} disabled={paying} className="mt-6 justify-center" data-testid="done-pay-button">{paying ? 'Opening payment…' : `Pay Rs ${payable.totalRupees.toLocaleString('en-IN')}`}</Button>
          {note ? <p className="mt-3 text-xs font-bold text-[#c0392b]" role="alert">{note}</p> : null}
          <a href={href} target="_blank" rel="noreferrer" className="mt-5 block text-xs font-bold text-[#686a70] underline">Skip payment, open WhatsApp</a>
        </div>
      ) : (
        <>
          <p className="mt-3 text-sm leading-6 text-[#686a70]">
            {payable === undefined || !exported ? 'Preparing your design to send…' : stay || cancelled ? `Send it to ${settings.studioName} on WhatsApp and we will check it, confirm the price and start printing.` : `Opening ${settings.studioName} on WhatsApp in ${seconds}…`}
          </p>
          {note ? <p className="mt-3 text-xs text-[#686a70]">{note}</p> : null}
          <a href={href} target="_blank" rel="noreferrer" className="button-coral mt-6 inline-flex" data-testid="done-whatsapp"><MessageCircle size={16} /> Open WhatsApp now</a>
          <p className="mt-4 text-xs text-[#99999e]">WhatsApp opens with your message ready. Nothing is sent until you press send.</p>
          {!stay && !cancelled && payable !== undefined ? <button type="button" onClick={() => setCancelled(true)} className="mt-4 block w-full text-xs font-bold text-[#686a70] underline">Stay on this page</button> : null}
        </>
      )}
      <Link to="/account" className="mt-4 inline-block text-sm font-bold text-[#e42b52] underline">Back to my dashboard</Link>
    </div>
  );
}

/** Landing page for Canva's redirect: validates the state with the server and connects the account. */
export function CanvaCallbackPage() {
  const { query, navigate } = useRouter();
  const { ready, user } = useAuth();
  const [message, setMessage] = useState('Connecting your Canva account…');
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!ready) return;
    if (!user) { setFailed(true); setMessage('Please log in to Shrishti first, then connect Canva again from your dashboard.'); return; }
    const code = query.get('code'), state = query.get('state'), denied = query.get('error');
    if (denied) { setFailed(true); setMessage('Canva access was not approved, so nothing was connected.'); return; }
    if (!code || !state) { setFailed(true); setMessage('This page is only opened by Canva after you approve access.'); return; }
    let live = true;
    void canvaApi.callback(code, state).then(async () => {
      if (!live) return;
      const intent = canvaIntent.take();
      if (intent) {
        try { setMessage('Opening your new design in Canva…'); const { design } = await canvaApi.createDesign({ title: intent.title, serviceId: intent.serviceId, spec: intent.spec }); lastDesign.set(design); window.location.replace(design.editUrl); return; }
        catch { /* fall back to the dashboard, where the design can be started again */ }
      }
      if (live) navigate('/account?canva=connected', { replace: true });
    }).catch((e) => { if (live) { setFailed(true); setMessage(e instanceof CanvaCallError ? e.message : 'We could not finish connecting Canva.'); } });
    return () => { live = false; };
  }, [query, navigate, ready, user]);
  return (
    <div className="mx-auto max-w-md px-6 py-24 text-center" role="status" aria-live="polite">
      {failed ? <StateMessage tone="error">{message}</StateMessage> : <><Loader2 className="mx-auto animate-spin text-[#e42b52]" size={28} /><p className="mt-4 text-sm text-[#686a70]">{message}</p></>}
      {failed ? <Link to="/account" className="button-coral mt-6 inline-flex">Back to my dashboard</Link> : null}
    </div>
  );
}

export { CALLBACK_PATH };
