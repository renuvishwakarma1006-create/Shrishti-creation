import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Check, FileUp, Loader2, Trash2 } from 'lucide-react';
import { Link } from '@/lib/router';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';
import { ORDER_STATUSES, orderStatusLabel, orderStatusStep } from '@/lib/orderStatus';
import { Badge, Button, StateMessage } from '@/components/ui';

/** Customer dashboard panels that read the prepared migration 003/004 tables. Every panel shows "setup pending" when its table does not exist yet. */

const card = 'rounded-[1.5rem] border border-[#ebe5de] bg-white p-6';
const fmt = (iso: string) => new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
const money = (n: number | null) => (n == null ? '' : `₹${Number(n).toLocaleString('en-IN')}`);
const missingTable = (m: string) => /relation|does not exist|schema cache|column|bucket not found/i.test(m);

function Pending({ what }: { what: string }) {
  return <p className="rounded-xl bg-[#faf8f5] p-4 text-sm leading-6 text-[#686a70]"><Badge tone="muted">Setup pending</Badge> <span className="ml-2">{what} will appear here once the studio finishes enabling this feature. Your enquiries are still received normally.</span></p>;
}

type Q = { id: string; service_title: string; total_amount: number; base_amount: number; rush_charge: number; extra_design_charge: number; quantity_note: string; notes: string; status: string; valid_until: string | null; created_at: string };
type Ord = { id: string; service_title: string; status: string; quantity: string; amount: number | null; design_url: string; created_at: string };
type Hist = { id: string; order_id: string; to_status: string; created_at: string };

export function OrderProgress({ status }: { status: string }) {
  if (status === 'cancelled') return <p className="mt-2 text-xs font-bold text-[#b42318]">This order was cancelled.</p>;
  const step = orderStatusStep(status);
  const steps = ORDER_STATUSES.filter((s) => s.value !== 'cancelled');
  return (
    <ol className="mt-3 flex flex-wrap gap-1.5" aria-label="Order progress">
      {steps.map((s, i) => <li key={s.value} aria-current={i === step ? 'step' : undefined} className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${i < step ? 'bg-[#e8f7ee] text-[#1c8a4a]' : i === step ? 'bg-[#e42b52] text-white' : 'bg-[#f3efe9] text-[#99999e]'}`}>{s.label}</li>)}
    </ol>
  );
}

export function QuotationsPanel() {
  const [rows, setRows] = useState<Q[] | 'pending' | 'error' | null>(null);
  const [busy, setBusy] = useState('');
  const [msg, setMsg] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const load = useCallback(async () => {
    if (!supabase) { setRows('pending'); return; }
    const { data, error } = await supabase.from('quotations').select('id, service_title, total_amount, base_amount, rush_charge, extra_design_charge, quantity_note, notes, status, valid_until, created_at').order('created_at', { ascending: false }).limit(20);
    if (error) setRows(missingTable(error.message) ? 'pending' : 'error'); else setRows((data ?? []) as unknown as Q[]);
  }, []);
  useEffect(() => { void load(); }, [load]);
  const respond = async (id: string, accept: boolean) => {
    if (!supabase) return;
    setBusy(id); setMsg(null);
    const { error } = await supabase.rpc('respond_to_quotation', { quotation: id, accept });
    setBusy('');
    if (error) setMsg({ tone: 'error', text: /not open/i.test(error.message) ? 'This quotation was already answered.' : 'We could not record your answer. Please try again.' });
    else { setMsg({ tone: 'success', text: accept ? 'Quotation approved. The studio will confirm your order.' : 'Quotation declined.' }); await load(); }
  };
  return (
    <section className={card} aria-labelledby="quotes-heading" data-testid="quotations-panel">
      <h2 id="quotes-heading" className="font-display text-lg font-semibold">Quotations</h2>
      <div className="mt-3 space-y-3">
        {msg ? <div role="status"><StateMessage tone={msg.tone}>{msg.text}</StateMessage></div> : null}
        {rows === null ? <Loader2 className="animate-spin" size={16} /> : null}
        {rows === 'pending' ? <Pending what="Quotations from the studio" /> : null}
        {rows === 'error' ? <StateMessage tone="error">We could not load your quotations.</StateMessage> : null}
        {Array.isArray(rows) && rows.length === 0 ? <p className="text-sm text-[#686a70]">No quotations yet. Once the studio reviews your enquiry, the quotation appears here for your approval.</p> : null}
        {Array.isArray(rows) ? rows.map((q) => (
          <div key={q.id} className="rounded-xl border border-[#f0ebe4] p-4 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2"><b>{q.service_title}</b><Badge tone={q.status === 'approved' ? 'green' : q.status === 'sent' ? 'coral' : 'neutral'}>{q.status}</Badge></div>
            <p className="mt-2 font-display text-xl font-semibold">{money(q.total_amount)}</p>
            <p className="mt-1 text-[11px] text-[#99999e]">Base {money(q.base_amount)}{q.rush_charge > 0 ? ` · Rush ${money(q.rush_charge)}` : ''}{q.extra_design_charge > 0 ? ` · Extra design ${money(q.extra_design_charge)}` : ''}{q.valid_until ? ` · Valid until ${fmt(q.valid_until)}` : ''}</p>
            {q.quantity_note || q.notes ? <p className="mt-2 text-[#686a70]">{[q.quantity_note, q.notes].filter(Boolean).join(' — ')}</p> : null}
            {q.status === 'sent' ? <div className="mt-3 flex gap-2"><Button variant="coral" onClick={() => void respond(q.id, true)} disabled={busy === q.id}><Check size={14} /> Approve quotation</Button><Button variant="outline" onClick={() => void respond(q.id, false)} disabled={busy === q.id}>Decline</Button></div> : null}
          </div>
        )) : null}
      </div>
    </section>
  );
}

/** Orders with a progress tracker and the dated status history written by a database trigger. */
export function OrderTrackingPanel() {
  const [orders, setOrders] = useState<Ord[] | 'pending' | 'error' | null>(null);
  const [history, setHistory] = useState<Hist[]>([]);
  useEffect(() => {
    let live = true;
    if (!supabase) { setOrders('pending'); return; }
    void (async () => {
      const o = await supabase!.from('orders').select('id, service_title, status, quantity, amount, design_url, created_at').order('created_at', { ascending: false }).limit(20);
      if (!live) return;
      if (o.error) { setOrders(missingTable(o.error.message) ? 'pending' : 'error'); return; }
      setOrders((o.data ?? []) as unknown as Ord[]);
      const h = await supabase!.from('order_status_history').select('id, order_id, to_status, created_at').order('created_at', { ascending: true }).limit(200);
      if (live && !h.error) setHistory((h.data ?? []) as unknown as Hist[]);
    })();
    return () => { live = false; };
  }, []);
  return (
    <section className={card} aria-labelledby="orders-heading" data-testid="orders-panel">
      <h2 id="orders-heading" className="font-display text-lg font-semibold">My orders and tracking</h2>
      <div className="mt-3 space-y-3">
        {orders === null ? <Loader2 className="animate-spin" size={16} /> : null}
        {orders === 'pending' ? <Pending what="Your orders and their status" /> : null}
        {orders === 'error' ? <StateMessage tone="error">We could not load your orders.</StateMessage> : null}
        {Array.isArray(orders) && orders.length === 0 ? <p className="text-sm text-[#686a70]">No orders yet. <Link to="/services" className="font-bold text-[#e42b52]">Browse services</Link></p> : null}
        {Array.isArray(orders) ? orders.map((o) => (
          <div key={o.id} className="rounded-xl border border-[#f0ebe4] p-4 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2"><span><b>{o.service_title}</b><span className="block text-[11px] text-[#99999e]">{fmt(o.created_at)}{o.quantity ? ` · ${o.quantity}` : ''}{o.amount != null ? ` · ${money(o.amount)}` : ''}</span></span><Badge tone="coral">{orderStatusLabel(o.status)}</Badge></div>
            <OrderProgress status={o.status} />
            {history.filter((h) => h.order_id === o.id).length ? <ul className="mt-3 space-y-0.5 text-[11px] text-[#99999e]">{history.filter((h) => h.order_id === o.id).map((h) => <li key={h.id}>{fmt(h.created_at)} · {orderStatusLabel(h.to_status)}</li>)}</ul> : null}
          </div>
        )) : null}
      </div>
    </section>
  );
}

type DesignRow = { id: string; title: string; service_id: string; edit_url: string; view_url: string; export_url: string; created_at: string };
export function MyDesignsPanel() {
  const [rows, setRows] = useState<DesignRow[] | 'pending' | 'error' | null>(null);
  useEffect(() => {
    let live = true;
    if (!supabase) { setRows('pending'); return; }
    void supabase.from('canva_designs').select('id, title, service_id, edit_url, view_url, export_url, created_at').order('created_at', { ascending: false }).limit(50).then(({ data, error }) => {
      if (!live) return;
      if (error) setRows(missingTable(error.message) ? 'pending' : 'error'); else setRows((data ?? []) as unknown as DesignRow[]);
    });
    return () => { live = false; };
  }, []);
  return (
    <section className={card} aria-labelledby="designs-heading" data-testid="designs-panel">
      <h2 id="designs-heading" className="font-display text-lg font-semibold">My designs</h2>
      <p className="mt-1 text-xs text-[#99999e]">Only links and details are kept here. The design itself stays in your Canva account.</p>
      <div className="mt-3">
        {rows === null ? <Loader2 className="animate-spin" size={16} /> : null}
        {rows === 'pending' ? <Pending what="Your saved Canva designs" /> : null}
        {rows === 'error' ? <StateMessage tone="error">We could not load your designs.</StateMessage> : null}
        {Array.isArray(rows) && rows.length === 0 ? <p className="text-sm text-[#686a70]">No saved designs yet. Create or save one from the Canva connection tab.</p> : null}
        {Array.isArray(rows) ? <ul className="divide-y divide-[#f0ebe4]">{rows.map((d) => (
          <li key={d.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"><span className="min-w-0"><b className="block truncate">{d.title || 'Untitled design'}</b><span className="text-[11px] text-[#99999e]">{fmt(d.created_at)}{d.service_id ? ` · ${d.service_id.replace(/-/g, ' ')}` : ''}</span></span>
            <span className="flex gap-2 text-xs">{d.edit_url ? <a href={d.edit_url} target="_blank" rel="noopener noreferrer" className="button-outline !px-3 !py-1.5">Open in Canva <ArrowUpRight size={12} /></a> : null}{d.export_url ? <a href={d.export_url} target="_blank" rel="noopener noreferrer" className="button-outline !px-3 !py-1.5">Export</a> : null}<Link to={`/quote?link=${encodeURIComponent(d.view_url || d.edit_url)}`} className="button-dark !px-3 !py-1.5">Send for printing</Link></span></li>
        ))}</ul> : null}
      </div>
    </section>
  );
}

const ALLOWED = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
const MAX_BYTES = 15 * 1024 * 1024;
export const validateUpload = (file: { type: string; size: number }): string | null =>
  !ALLOWED.includes(file.type) ? 'Only JPG, PNG, WebP images and PDF files are accepted.' : file.size <= 0 ? 'That file is empty.' : file.size > MAX_BYTES ? 'That file is larger than 15 MB.' : null;
export const safeFileName = (name: string): string => name.normalize('NFKD').replace(/[^a-zA-Z0-9._-]+/g, '-').replace(/^[.-]+/, '').slice(-80) || 'file';

type FileRow = { id: string; path: string; name: string; mime_type: string; size_bytes: number; created_at: string };
export function UploadsPanel() {
  const { user } = useAuth();
  const [rows, setRows] = useState<FileRow[] | 'pending' | 'error' | null>(null);
  const [msg, setMsg] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const load = useCallback(async () => {
    if (!supabase) { setRows('pending'); return; }
    const { data, error } = await supabase.from('customer_files').select('id, path, name, mime_type, size_bytes, created_at').order('created_at', { ascending: false }).limit(50);
    if (error) setRows(missingTable(error.message) ? 'pending' : 'error'); else setRows((data ?? []) as unknown as FileRow[]);
  }, []);
  useEffect(() => { void load(); }, [load]);
  const upload = async (file: File | undefined) => {
    if (!file || !supabase || !user) return;
    const problem = validateUpload(file);
    if (problem) { setMsg({ tone: 'error', text: problem }); return; }
    setBusy(true); setMsg(null);
    const path = `${user.id}/${crypto.randomUUID()}-${safeFileName(file.name)}`;
    const up = await supabase.storage.from('customer-uploads').upload(path, file, { contentType: file.type, upsert: false });
    if (up.error) { setBusy(false); setMsg({ tone: 'error', text: missingTable(up.error.message) ? 'File uploads are not switched on yet.' : 'We could not upload that file.' }); return; }
    const rec = await supabase.from('customer_files').insert({ user_id: user.id, path, name: file.name.slice(0, 200), mime_type: file.type, size_bytes: file.size });
    if (rec.error) { await supabase.storage.from('customer-uploads').remove([path]); setBusy(false); setMsg({ tone: 'error', text: 'We could not save that file.' }); return; }
    setBusy(false); setMsg({ tone: 'success', text: 'File uploaded.' }); if (input.current) input.current.value = ''; await load();
  };
  const open = async (f: FileRow) => {
    if (!supabase) return;
    const { data } = await supabase.storage.from('customer-uploads').createSignedUrl(f.path, 60);
    if (data?.signedUrl) window.open(data.signedUrl, '_blank', 'noopener');
  };
  const remove = async (f: FileRow) => {
    if (!supabase) return;
    await supabase.storage.from('customer-uploads').remove([f.path]);
    await supabase.from('customer_files').delete().eq('id', f.id);
    await load();
  };
  return (
    <section className={card} aria-labelledby="files-heading" data-testid="uploads-panel">
      <h2 id="files-heading" className="font-display text-lg font-semibold">Uploaded files</h2>
      <p className="mt-1 text-xs text-[#99999e]">Photos, logos or a PDF for your order. JPG, PNG, WebP or PDF, up to 15 MB each. Only you and the studio can see them.</p>
      <div className="mt-4 space-y-3">
        {msg ? <div role={msg.tone === 'error' ? 'alert' : 'status'}><StateMessage tone={msg.tone}>{msg.text}</StateMessage></div> : null}
        {rows === 'pending' ? <Pending what="File uploads" /> : (
          <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-dashed border-[#d9d0c5] p-4 text-sm font-bold text-[#3c3e43] hover:border-[#e42b52]">
            <FileUp size={18} /> {busy ? 'Uploading…' : 'Choose a file to upload'}
            <input ref={input} type="file" aria-label="Upload a file" accept=".jpg,.jpeg,.png,.webp,.pdf,image/jpeg,image/png,image/webp,application/pdf" className="sr-only" disabled={busy} onChange={(e) => void upload(e.target.files?.[0])} />
          </label>
        )}
        {rows === null ? <Loader2 className="animate-spin" size={16} /> : null}
        {rows === 'error' ? <StateMessage tone="error">We could not load your files.</StateMessage> : null}
        {Array.isArray(rows) && rows.length === 0 ? <p className="text-sm text-[#686a70]">No files uploaded yet.</p> : null}
        {Array.isArray(rows) ? <ul className="divide-y divide-[#f0ebe4]">{rows.map((f) => <li key={f.id} className="flex items-center justify-between gap-3 py-3 text-sm"><span className="min-w-0"><b className="block truncate">{f.name}</b><span className="text-[11px] text-[#99999e]">{fmt(f.created_at)} · {(f.size_bytes / 1024).toFixed(0)} KB</span></span><span className="flex gap-2"><Button variant="outline" onClick={() => void open(f)}>Open</Button><Button variant="ghost" onClick={() => void remove(f)} aria-label={`Delete ${f.name}`}><Trash2 size={14} /></Button></span></li>)}</ul> : null}
      </div>
    </section>
  );
}

export function OverviewPanel({ go }: { go: (tab: string) => void }) {
  const [counts, setCounts] = useState<{ orders: number | null; enquiries: number | null; quotes: number | null; designs: number | null }>({ orders: null, enquiries: null, quotes: null, designs: null });
  useEffect(() => {
    const db = supabase; if (!db) return;
    let live = true;
    const count = async (table: string, filter?: [string, string]) => { let q = db.from(table).select('id', { count: 'exact', head: true }); if (filter) q = q.eq(filter[0], filter[1]); const { count: n, error } = await q; return error ? null : n; };
    void Promise.all([count('orders'), count('enquiries'), count('quotations', ['status', 'sent']), count('canva_designs')]).then(([orders, enquiries, quotes, designs]) => { if (live) setCounts({ orders, enquiries, quotes, designs }); });
    return () => { live = false; };
  }, []);
  const tile = (label: string, value: number | null, tab: string) => (
    <button key={label} type="button" onClick={() => go(tab)} className="rounded-2xl border border-[#ebe5de] bg-white p-5 text-left transition hover:border-[#e42b52]/40">
      <span className="font-display text-3xl font-semibold">{value ?? '—'}</span><span className="mt-1 block text-xs font-bold text-[#686a70]">{label}</span>
    </button>
  );
  return (
    <section aria-label="Overview" data-testid="overview-panel" className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{tile('Enquiries', counts.enquiries, 'enquiries')}{tile('Orders', counts.orders, 'orders')}{tile('Quotations awaiting you', counts.quotes, 'orders')}{tile('Saved designs', counts.designs, 'designs')}</div>
      <div className={card}><p className="text-sm leading-6 text-[#686a70]">A dash means that part of your account is not enabled yet. <Link to="/services" className="font-bold text-[#e42b52]">Start a new design</Link> or <Link to="/quote" className="font-bold text-[#e42b52]">send an enquiry</Link>.</p></div>
    </section>
  );
}
