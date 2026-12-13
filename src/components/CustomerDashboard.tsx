import { useCallback, useEffect, useState } from 'react';
import { ArrowUpRight, Check, Link2, Loader2, Palette, Unplug } from 'lucide-react';
import { Link, useRouter } from '@/lib/router';
import { supabase } from '@/lib/supabase';
import { useServices } from '@/lib/services';
import { useAuth } from '@/lib/auth';
import { canvaApi, CALLBACK_PATH, CanvaCallError, type CanvaDesignInfo, type CanvaStatus } from '@/lib/canva';
import { Badge, Button, Field, Select, StateMessage, TextInput } from '@/components/ui';

/** Customer dashboard sections: Canva connection and design records, orders, enquiries. Nothing here pretends Canva editing happens on Shrishti. */

type Load<T> = { state: 'loading' } | { state: 'ready'; rows: T[] } | { state: 'pending' } | { state: 'error'; message: string };

function useOwnRows<T>(table: 'orders' | 'enquiries' | 'canva_designs', columns: string): Load<T> {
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

export function CanvaPanel({ presetServiceId }: { presetServiceId?: string }) {
  const { services } = useServices();
  const [status, setStatus] = useState<CanvaStatus | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const [designs, setDesigns] = useState<CanvaDesignInfo[] | null>(null);
  const [serviceId, setServiceId] = useState(presetServiceId ?? '');
  const [title, setTitle] = useState('');
  const [exportMsg, setExportMsg] = useState('');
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
      window.open(design.editUrl, '_blank', 'noopener');
      setTitle(''); await loadDesigns();
    } catch (e) { setError(messageOf(e)); }
    setBusy('');
  };
  const open = async (d: CanvaDesignInfo) => {
    setBusy(`open-${d.canvaDesignId}`); setError('');
    try { const { design } = await canvaApi.getDesign(d.canvaDesignId); window.open(design.editUrl || design.viewUrl, '_blank', 'noopener'); } catch (e) { setError(messageOf(e)); }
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
      const { jobId } = await canvaApi.exportStart(d.canvaDesignId, format);
      for (let i = 0; i < 20; i++) {
        await new Promise((r) => setTimeout(r, 1500));
        const s = await canvaApi.exportStatus(jobId);
        if (s.status === 'success' && s.urls[0]) { await canvaApi.saveDesign({ canvaDesignId: d.canvaDesignId, exportUrl: s.urls[0] }); setExportMsg(`Export ready: ${s.urls[0]}`); await loadDesigns(); break; }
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

type OrderRow = { id: string; service_title: string; status: string; quantity: string; amount: number | null; created_at: string };
type EnquiryRow = { id: string; product_name: string; status: string; created_at: string; quantity: string };
const ORDER_LABEL: Record<string, string> = { new: 'Received', in_design: 'In design', proof_sent: 'Proof sent', approved: 'Approved', printing: 'Printing', ready: 'Ready', delivered: 'Delivered', cancelled: 'Cancelled' };
const ENQ_LABEL: Record<string, string> = { new: 'Received', review: 'Under review', quoted: 'Quoted', closed: 'Closed' };
const fmt = (iso: string) => new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

export function OrdersPanel() {
  const load = useOwnRows<OrderRow>('orders', 'id, service_title, status, quantity, amount, created_at');
  return (
    <section className={card} aria-labelledby="orders-heading" data-testid="orders-panel">
      <h2 id="orders-heading" className="font-display text-lg font-semibold">Recent orders</h2>
      <div className="mt-3">
        {load.state === 'loading' ? <Loader2 className="animate-spin" size={16} /> : null}
        {load.state === 'pending' ? <Pending what="Your orders and their status" /> : null}
        {load.state === 'error' ? <StateMessage tone="error">{load.message}</StateMessage> : null}
        {load.state === 'ready' && load.rows.length === 0 ? <p className="text-sm text-[#686a70]">No orders yet. <Link to="/services" className="font-bold text-[#e42b52]">Browse services</Link></p> : null}
        {load.state === 'ready' ? <ul className="divide-y divide-[#f0ebe4]">{load.rows.map((o) => <li key={o.id} className="flex items-center justify-between gap-3 py-3 text-sm"><span><b>{o.service_title}</b><span className="block text-[11px] text-[#99999e]">{fmt(o.created_at)}{o.quantity ? ` · ${o.quantity}` : ''}</span></span><Badge tone="coral">{ORDER_LABEL[o.status] ?? o.status}</Badge></li>)}</ul> : null}
      </div>
    </section>
  );
}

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
    void canvaApi.callback(code, state).then(() => { if (live) navigate('/account?canva=connected', { replace: true }); }).catch((e) => { if (live) { setFailed(true); setMessage(e instanceof CanvaCallError ? e.message : 'We could not finish connecting Canva.'); } });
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
