import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Loader2, Plus, Save } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { SERVICES, SERVICE_CATEGORIES } from '@/data/services';
import { ORDER_STATUSES } from '@/lib/orderStatus';
import { BUSINESS_TYPES } from '@/data/businesses';
import { Badge, Button, Field, Modal, Select, StateMessage, TextArea, TextInput } from '@/components/ui';

/**
 * Studio sections added for the services / orders / Canva restructure. They talk to Supabase with the studio user's
 * own session, so row level security (is_studio_user) decides what is allowed. If the tables do not exist yet
 * (migration 003 not applied) each section says so instead of pretending.
 */

function Panel({ title, subtitle, action, children }: { title: string; subtitle?: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="rounded-2xl border border-[#e6e0d8] bg-white p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div><h2 className="font-display text-xl font-semibold tracking-[-0.03em]">{title}</h2>{subtitle ? <p className="mt-1 text-xs leading-5 text-[#8a8b90]">{subtitle}</p> : null}</div>
        {action}
      </div>
      <div className="mt-5">{children}</div>
    </section>
  );
}

const missingTable = (message: string) => /relation|does not exist|schema cache|Could not find the table/i.test(message);
const PENDING_V5 = 'Reviews and templates need migration 005, which is prepared but not applied yet. Until then these screens stay empty.';
const PENDING = 'The services, orders and Canva tables have not been created yet (migration 003 is prepared but not applied). Until then the public site shows the built-in service list and these screens are read-only.';

/* ------------------------------------------------------------------ services */
type SvcRow = { id: string; category_id: string; title: string; description: string; image: string; price_from: number | null; price_note: string; status: string; sort_order: number };
type CatRow = { id: string; name: string; description: string; accent: string; sort_order: number; status: string };

export function AdminServicesSection() {
  const [cats, setCats] = useState<CatRow[]>([]);
  const [rows, setRows] = useState<SvcRow[]>([]);
  const [state, setState] = useState<'loading' | 'ready' | 'pending' | 'error'>('loading');
  const [error, setError] = useState('');
  const [draft, setDraft] = useState<SvcRow | null>(null);
  const [catDraft, setCatDraft] = useState<CatRow | null>(null);

  const load = useCallback(async () => {
    if (!supabase) { setState('pending'); return; }
    const [c, s] = await Promise.all([supabase.from('service_categories').select('id, name, description, accent, sort_order, status').order('sort_order'), supabase.from('services').select('id, category_id, title, description, image, price_from, price_note, status, sort_order').order('sort_order')]);
    const err = c.error ?? s.error;
    if (err) { if (missingTable(err.message)) setState('pending'); else { setState('error'); setError(err.message); } return; }
    setCats((c.data ?? []) as CatRow[]); setRows((s.data ?? []) as SvcRow[]); setState('ready');
  }, []);
  useEffect(() => { void load(); }, [load]);

  const saveService = async (row: SvcRow) => {
    if (!supabase) return;
    const { error: e } = await supabase.from('services').upsert({ ...row, price_from: row.price_from === null || Number.isNaN(row.price_from) ? null : row.price_from }, { onConflict: 'id' });
    if (e) { setError(e.message); return; }
    setDraft(null); setError(''); await load();
  };
  const saveCategory = async (row: CatRow) => {
    if (!supabase) return;
    const { error: e } = await supabase.from('service_categories').upsert(row, { onConflict: 'id' });
    if (e) { setError(e.message); return; }
    setCatDraft(null); setError(''); await load();
  };
  const seed = async () => {
    if (!supabase) return;
    setError('');
    const a = await supabase.from('service_categories').upsert(SERVICE_CATEGORIES.map((c) => ({ id: c.id, name: c.name, description: c.description, accent: c.accent, sort_order: c.sortOrder, status: c.status })), { onConflict: 'id', ignoreDuplicates: true });
    if (a.error) { setError(a.error.message); return; }
    const b = await supabase.from('services').upsert(SERVICES.map((s) => ({ id: s.id, category_id: s.categoryId, title: s.title, description: s.description, image: '', price_from: null, price_note: '', canva_spec: s.canva, delivery_note: s.deliveryNote, status: s.status, sort_order: s.sortOrder })), { onConflict: 'id', ignoreDuplicates: true });
    if (b.error) { setError(b.error.message); return; }
    await load();
  };

  const blank = (): SvcRow => ({ id: `svc-${Math.random().toString(36).slice(2, 8)}`, category_id: cats[0]?.id ?? '', title: '', description: '', image: '', price_from: null, price_note: '', status: 'active', sort_order: rows.length + 1 });

  if (state === 'loading') return <Loader2 className="animate-spin" />;
  if (state === 'pending') return <Panel title="Services" subtitle="Service catalogue and prices"><StateMessage tone="info">{PENDING}</StateMessage></Panel>;
  return (
    <>
      <Panel title="Services" subtitle="Set the price of each product here. A product with a price can be bought and paid online; leave it empty to show 'Request a quote'." action={<div className="flex gap-2">{rows.length === 0 ? <Button variant="outline" onClick={() => void seed()}>Add the standard services</Button> : null}<Button variant="dark" onClick={() => setDraft(blank())} disabled={!cats.length}><Plus size={15} /> Add service</Button></div>}>
        {error ? <div className="mb-4"><StateMessage tone="error">{error}</StateMessage></div> : null}
        {state === 'error' ? null : (
          <div className="divide-y divide-[#f0ece6]">
            {rows.map((s) => (
              <div key={s.id} className="flex flex-wrap items-center gap-4 py-3">
                <div className="min-w-0 flex-1"><p className="truncate text-sm font-bold">{s.title}</p><p className="text-[11px] text-[#8a8b90]">{cats.find((c) => c.id === s.category_id)?.name} · {s.price_from ? `₹${s.price_from}` : 'Request a quote'}</p></div>
                <label className="flex items-center gap-1 text-xs font-bold text-[#62646b]">₹
                  <input aria-label={`Price for ${s.title}`} inputMode="decimal" defaultValue={s.price_from ?? ''} placeholder="Quote" onBlur={(e) => { const v = e.target.value.replace(/[^\d.]/g, ''); const next = v === '' ? null : Number(v); if (next !== s.price_from) void saveService({ ...s, price_from: next }); }} className="w-24 rounded-lg border border-[#e4ddd4] px-2 py-1.5 text-xs outline-none focus:border-[#e42b52]" />
                </label>
                <button type="button" role="switch" aria-checked={s.status === 'active'} aria-label={`${s.title} available`} onClick={() => void saveService({ ...s, status: s.status === 'active' ? 'inactive' : 'active' })} className={`rounded-full px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.12em] ${s.status === 'active' ? 'bg-[#e7f7ee] text-[#1f8a52]' : 'bg-[#f1efeb] text-[#8a8b90]'}`}>{s.status === 'active' ? 'Available' : 'Hidden'}</button>
                <Button variant="outline" onClick={() => setDraft(s)} className="!px-4 !py-2">Edit</Button>
              </div>
            ))}
            {rows.length === 0 ? <p className="py-6 text-sm text-[#686a70]">No services yet. Add the standard list, then set prices.</p> : null}
          </div>
        )}
      </Panel>
      <div className="mt-6" />
      <Panel title="Service categories" action={<Button variant="outline" onClick={() => setCatDraft({ id: `cat-${Math.random().toString(36).slice(2, 7)}`, name: '', description: '', accent: '#1e2024', sort_order: cats.length + 1, status: 'active' })}><Plus size={15} /> Add category</Button>}>
        <div className="divide-y divide-[#f0ece6]">{cats.map((c) => <div key={c.id} className="flex items-center gap-4 py-3"><span className="h-4 w-4 rounded-full" style={{ background: c.accent }} /><p className="flex-1 text-sm font-bold">{c.name}</p><Button variant="outline" onClick={() => setCatDraft(c)} className="!px-4 !py-2">Edit</Button></div>)}</div>
      </Panel>
      {draft ? (
        <Modal open onClose={() => setDraft(null)} maxWidth="max-w-xl">
          <div className="space-y-5 p-6 sm:p-8">
            <h2 className="font-display text-2xl font-semibold">Service</h2>
            <Field label="Title"><TextInput value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} /></Field>
            <Field label="Description"><TextArea rows={3} value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} /></Field>
            <Field label="Category"><Select value={draft.category_id} onChange={(e) => setDraft({ ...draft, category_id: e.target.value })}>{cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></Field>
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="Price in rupees" hint="Empty = Request a quote"><TextInput inputMode="decimal" value={draft.price_from ?? ''} onChange={(e) => { const v = e.target.value.replace(/[^\d.]/g, ''); setDraft({ ...draft, price_from: v === '' ? null : Number(v) }); }} /></Field>
              <Field label="Price note"><TextInput value={draft.price_note} onChange={(e) => setDraft({ ...draft, price_note: e.target.value })} placeholder="e.g. per 100 cards" /></Field>
            </div>
            <Field label="Preview image link (https, optional)" hint="Use genuine studio work or properly licensed images."><TextInput value={draft.image} onChange={(e) => setDraft({ ...draft, image: e.target.value })} /></Field>
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="Sort order"><TextInput inputMode="numeric" value={draft.sort_order} onChange={(e) => setDraft({ ...draft, sort_order: Number(e.target.value.replace(/\D/g, '')) })} /></Field>
              <Field label="Status"><Select value={draft.status} onChange={(e) => setDraft({ ...draft, status: e.target.value })}><option value="active">Active</option><option value="inactive">Inactive</option></Select></Field>
            </div>
            <div className="flex justify-end gap-3"><Button variant="outline" onClick={() => setDraft(null)}>Cancel</Button><Button variant="dark" disabled={!draft.title.trim() || !draft.category_id || (draft.image !== '' && !/^https:\/\//.test(draft.image))} onClick={() => void saveService({ ...draft, title: draft.title.trim() })}><Save size={15} /> Save service</Button></div>
          </div>
        </Modal>
      ) : null}
      {catDraft ? (
        <Modal open onClose={() => setCatDraft(null)} maxWidth="max-w-lg">
          <div className="space-y-5 p-6 sm:p-8">
            <h2 className="font-display text-2xl font-semibold">Category</h2>
            <Field label="Name"><TextInput value={catDraft.name} onChange={(e) => setCatDraft({ ...catDraft, name: e.target.value })} /></Field>
            <Field label="Description"><TextArea rows={2} value={catDraft.description} onChange={(e) => setCatDraft({ ...catDraft, description: e.target.value })} /></Field>
            <Field label="Status"><Select value={catDraft.status} onChange={(e) => setCatDraft({ ...catDraft, status: e.target.value })}><option value="active">Active</option><option value="inactive">Inactive</option></Select></Field>
            <div className="flex justify-end gap-3"><Button variant="outline" onClick={() => setCatDraft(null)}>Cancel</Button><Button variant="dark" disabled={!catDraft.name.trim()} onClick={() => void saveCategory({ ...catDraft, name: catDraft.name.trim() })}><Save size={15} /> Save category</Button></div>
          </div>
        </Modal>
      ) : null}
    </>
  );
}

/* ------------------------------------------------------------------ orders */
type OrderRow = { id: string; customer_name: string; customer_phone: string; service_title: string; quantity: string; amount: number | null; design_url: string; status: string; notes: string; created_at: string };


export function AdminOrdersSection() {
  const [rows, setRows] = useState<OrderRow[]>([]);
  const [state, setState] = useState<'loading' | 'ready' | 'pending' | 'error'>('loading');
  const [error, setError] = useState('');
  const [draft, setDraft] = useState<Partial<OrderRow> | null>(null);
  const load = useCallback(async () => {
    if (!supabase) { setState('pending'); return; }
    const { data, error: e } = await supabase.from('orders').select('id, customer_name, customer_phone, service_title, quantity, amount, design_url, status, notes, created_at').order('created_at', { ascending: false }).limit(200);
    if (e) { if (missingTable(e.message)) setState('pending'); else { setState('error'); setError(e.message); } return; }
    setRows((data ?? []) as OrderRow[]); setState('ready');
  }, []);
  useEffect(() => { void load(); }, [load]);
  const setStatus = async (id: string, status: string) => { if (!supabase) return; const { error: e } = await supabase.from('orders').update({ status }).eq('id', id); if (e) setError(e.message); else await load(); };
  const create = async () => {
    if (!supabase || !draft?.service_title?.trim()) return;
    const { error: e } = await supabase.from('orders').insert({ customer_name: draft.customer_name ?? '', customer_phone: draft.customer_phone ?? '', service_title: draft.service_title.trim(), quantity: draft.quantity ?? '', amount: draft.amount ?? null, design_url: draft.design_url ?? '', notes: draft.notes ?? '' });
    if (e) { setError(e.message); return; }
    setDraft(null); setError(''); await load();
  };
  if (state === 'loading') return <Loader2 className="animate-spin" />;
  if (state === 'pending') return <Panel title="Orders" subtitle="Orders and their status"><StateMessage tone="info">{PENDING}</StateMessage></Panel>;
  return (
    <>
      <Panel title="Orders" subtitle="Create an order from a quoted enquiry and update its status." action={<Button variant="dark" onClick={() => setDraft({})}><Plus size={15} /> New order</Button>}>
        {error ? <div className="mb-4"><StateMessage tone="error">{error}</StateMessage></div> : null}
        <div className="divide-y divide-[#f0ece6]">
          {rows.map((o) => (
            <div key={o.id} className="flex flex-wrap items-center gap-4 py-3">
              <div className="min-w-0 flex-1"><p className="truncate text-sm font-bold">{o.service_title} · {o.customer_name || 'Customer'}</p><p className="text-[11px] text-[#8a8b90]">{new Date(o.created_at).toLocaleDateString('en-IN')} {o.quantity ? `· ${o.quantity}` : ''} {o.amount ? `· ₹${o.amount}` : ''}</p></div>
              <Select aria-label="Order status" value={o.status} onChange={(e) => void setStatus(o.id, e.target.value)} className="!w-auto !py-2 text-xs">{ORDER_STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}</Select>
            </div>
          ))}
          {rows.length === 0 ? <p className="py-6 text-sm text-[#686a70]">No orders yet.</p> : null}
        </div>
      </Panel>
      {draft ? (
        <Modal open onClose={() => setDraft(null)} maxWidth="max-w-lg">
          <div className="space-y-5 p-6 sm:p-8">
            <h2 className="font-display text-2xl font-semibold">New order</h2>
            <Field label="Service"><TextInput value={draft.service_title ?? ''} onChange={(e) => setDraft({ ...draft, service_title: e.target.value })} /></Field>
            <div className="grid gap-5 sm:grid-cols-2"><Field label="Customer name"><TextInput value={draft.customer_name ?? ''} onChange={(e) => setDraft({ ...draft, customer_name: e.target.value })} /></Field><Field label="Phone"><TextInput value={draft.customer_phone ?? ''} onChange={(e) => setDraft({ ...draft, customer_phone: e.target.value })} /></Field></div>
            <div className="grid gap-5 sm:grid-cols-2"><Field label="Quantity"><TextInput value={draft.quantity ?? ''} onChange={(e) => setDraft({ ...draft, quantity: e.target.value })} /></Field><Field label="Agreed amount (₹)"><TextInput inputMode="decimal" value={draft.amount ?? ''} onChange={(e) => { const v = e.target.value.replace(/[^\d.]/g, ''); setDraft({ ...draft, amount: v === '' ? null : Number(v) }); }} /></Field></div>
            <Field label="Design link"><TextInput value={draft.design_url ?? ''} onChange={(e) => setDraft({ ...draft, design_url: e.target.value })} /></Field>
            <div className="flex justify-end gap-3"><Button variant="outline" onClick={() => setDraft(null)}>Cancel</Button><Button variant="dark" disabled={!draft.service_title?.trim()} onClick={() => void create()}><Save size={15} /> Create order</Button></div>
          </div>
        </Modal>
      ) : null}
    </>
  );
}

/* ------------------------------------------------------------------ quotations */
type QuoteRow = { id: string; order_id: string | null; user_id: string | null; customer_name: string; service_title: string; base_amount: number; rush_charge: number; extra_design_charge: number; total_amount: number; quantity_note: string; notes: string; status: string; valid_until: string | null; created_at: string };
type OrderOpt = { id: string; user_id: string | null; customer_name: string; service_title: string };
const PENDING4 = 'Quotations, notifications and payments need migration 004, which is prepared but not applied yet.';
const rupees = (n: number) => `₹${Number(n).toLocaleString('en-IN')}`;

export function AdminQuotationsSection() {
  const [rows, setRows] = useState<QuoteRow[]>([]);
  const [orders, setOrders] = useState<OrderOpt[]>([]);
  const [state, setState] = useState<'loading' | 'ready' | 'pending'>('loading');
  const [error, setError] = useState('');
  const [draft, setDraft] = useState<{ order_id: string; base: string; rush: string; extra: string; quantity_note: string; notes: string; valid_until: string } | null>(null);
  const load = useCallback(async () => {
    if (!supabase) { setState('pending'); return; }
    const q = await supabase.from('quotations').select('id, order_id, user_id, customer_name, service_title, base_amount, rush_charge, extra_design_charge, total_amount, quantity_note, notes, status, valid_until, created_at').order('created_at', { ascending: false }).limit(200);
    if (q.error) { if (missingTable(q.error.message)) setState('pending'); else { setError(q.error.message); setState('ready'); } return; }
    setRows((q.data ?? []) as QuoteRow[]);
    const o = await supabase.from('orders').select('id, user_id, customer_name, service_title').order('created_at', { ascending: false }).limit(200);
    setOrders((o.data ?? []) as OrderOpt[]); setState('ready');
  }, []);
  useEffect(() => { void load(); }, [load]);
  const num = (v: string) => (v.trim() === '' ? 0 : Number(v));
  const valid = draft ? draft.order_id !== '' && Number.isFinite(num(draft.base)) && num(draft.base) > 0 && num(draft.rush) >= 0 && num(draft.extra) >= 0 : false;
  const create = async () => {
    if (!supabase || !draft || !valid) return;
    const order = orders.find((o) => o.id === draft.order_id);
    const { error: e } = await supabase.from('quotations').insert({ order_id: draft.order_id, user_id: order?.user_id ?? null, customer_name: order?.customer_name ?? '', service_title: order?.service_title ?? '', base_amount: num(draft.base), rush_charge: num(draft.rush), extra_design_charge: num(draft.extra), quantity_note: draft.quantity_note, notes: draft.notes, valid_until: draft.valid_until || null, status: 'draft' });
    if (e) { setError(e.message); return; }
    setDraft(null); setError(''); await load();
  };
  const [link, setLink] = useState<{ url: string; title: string } | null>(null);
  const makeLink = async (q: QuoteRow) => {
    if (!supabase) return;
    const { data, error: e } = await supabase.rpc('issue_quote_link', { p_quotation_id: q.id });
    if (e || typeof data !== 'string') { setError(e?.message ?? 'Could not create the link. Migration 008 may not be applied yet.'); return; }
    setLink({ url: `${window.location.origin}/pay/${data}`, title: q.service_title }); setError(''); await load();
  };
  const setStatus = async (id: string, status: string) => { if (!supabase) return; const { error: e } = await supabase.from('quotations').update({ status }).eq('id', id); if (e) setError(e.message); else await load(); };
  if (state === 'loading') return <Loader2 className="animate-spin" />;
  if (state === 'pending') return <Panel title="Quotations" subtitle="Create quotations and send them for customer approval"><StateMessage tone="info">{PENDING4}</StateMessage></Panel>;
  return (
    <>
      <Panel title="Quotations" subtitle="Enquiry, then your quotation, then the customer approves, then the order is confirmed. Amounts are always yours to enter." action={<Button variant="dark" onClick={() => setDraft({ order_id: '', base: '', rush: '', extra: '', quantity_note: '', notes: '', valid_until: '' })}><Plus size={15} /> New quotation</Button>}>
        {error ? <div className="mb-4"><StateMessage tone="error">{error}</StateMessage></div> : null}
        <div className="divide-y divide-[#f0ece6]">
          {rows.map((q) => (
            <div key={q.id} className="flex flex-wrap items-center gap-4 py-3">
              <div className="min-w-0 flex-1"><p className="truncate text-sm font-bold">{q.service_title} · {q.customer_name || 'Customer'}</p><p className="text-[11px] text-[#8a8b90]">{rupees(q.total_amount)} (base {rupees(q.base_amount)}{q.rush_charge > 0 ? `, rush ${rupees(q.rush_charge)}` : ''}{q.extra_design_charge > 0 ? `, extra design ${rupees(q.extra_design_charge)}` : ''}){q.user_id ? '' : ' · customer has no account, send by WhatsApp'}</p></div>
              <Badge tone={q.status === 'approved' ? 'green' : q.status === 'sent' ? 'coral' : 'neutral'}>{q.status}</Badge>
              {q.order_id && (q.status === 'draft' || q.status === 'sent' || q.status === 'approved') ? <Button variant="coral" data-testid="get-pay-link" onClick={() => void makeLink(q)}>Get payment link</Button> : null}
              {q.status === 'sent' ? <Button variant="outline" onClick={() => void setStatus(q.id, 'expired')}>Withdraw</Button> : null}
            </div>
          ))}
          {rows.length === 0 ? <p className="py-6 text-sm text-[#686a70]">No quotations yet. Create an order first, then a quotation for it.</p> : null}
        </div>
      </Panel>
      {link ? (
        <Modal open onClose={() => setLink(null)} maxWidth="max-w-lg">
          <div className="space-y-4 p-6 sm:p-8" data-testid="pay-link-modal">
            <h2 className="font-display text-2xl font-semibold">Payment link</h2>
            <p className="text-sm text-[#686a70]">Send this private link to the customer for “{link.title}”. Anyone with the link can see the quotation and pay it, so send it only to the customer. Creating a new link replaces this one.</p>
            <TextInput readOnly value={link.url} onFocus={(e) => e.currentTarget.select()} aria-label="Payment link" />
            <div className="flex flex-wrap gap-3">
              <Button variant="dark" onClick={() => void navigator.clipboard?.writeText(link.url)}>Copy link</Button>
              <a className="button-outline inline-flex items-center rounded-full px-5 py-2 text-xs font-bold" target="_blank" rel="noreferrer" href={`https://wa.me/?text=${encodeURIComponent(`Your quotation for ${link.title}: ${link.url}`)}`}>Open in WhatsApp</a>
            </div>
          </div>
        </Modal>
      ) : null}
      {draft ? (
        <Modal open onClose={() => setDraft(null)} maxWidth="max-w-lg">
          <div className="space-y-5 p-6 sm:p-8">
            <h2 className="font-display text-2xl font-semibold">New quotation</h2>
            <Field label="Order"><Select aria-label="Order for the quotation" value={draft.order_id} onChange={(e) => setDraft({ ...draft, order_id: e.target.value })}><option value="">Choose an order</option>{orders.map((o) => <option key={o.id} value={o.id}>{o.service_title} · {o.customer_name || 'Customer'}</option>)}</Select></Field>
            <div className="grid gap-5 sm:grid-cols-3">
              <Field label="Base (₹)"><TextInput inputMode="decimal" value={draft.base} onChange={(e) => setDraft({ ...draft, base: e.target.value.replace(/[^\d.]/g, '') })} /></Field>
              <Field label="Rush charge (₹)"><TextInput inputMode="decimal" value={draft.rush} onChange={(e) => setDraft({ ...draft, rush: e.target.value.replace(/[^\d.]/g, '') })} /></Field>
              <Field label="Extra design (₹)"><TextInput inputMode="decimal" value={draft.extra} onChange={(e) => setDraft({ ...draft, extra: e.target.value.replace(/[^\d.]/g, '') })} /></Field>
            </div>
            <Field label="Quantity or estimate note"><TextInput value={draft.quantity_note} onChange={(e) => setDraft({ ...draft, quantity_note: e.target.value })} placeholder="e.g. 500 cards, 300 gsm" /></Field>
            <Field label="Notes for the customer"><TextArea rows={2} value={draft.notes} onChange={(e) => setDraft({ ...draft, notes: e.target.value })} /></Field>
            <Field label="Valid until (optional)"><TextInput type="date" value={draft.valid_until} onChange={(e) => setDraft({ ...draft, valid_until: e.target.value })} /></Field>
            <div className="flex justify-end gap-3"><Button variant="outline" onClick={() => setDraft(null)}>Cancel</Button><Button variant="dark" disabled={!valid} onClick={() => void create()}><Save size={15} /> Save as draft</Button></div>
          </div>
        </Modal>
      ) : null}
    </>
  );
}

/* ------------------------------------------------------------------ notifications */
type TemplateRow = { key: string; channel: string; title: string; body: string; enabled: boolean };
type OutboxRow = { id: string; template_key: string; status: string; customer_consent: boolean; created_at: string };

export function AdminNotificationsSection() {
  const [tpl, setTpl] = useState<TemplateRow[]>([]);
  const [out, setOut] = useState<OutboxRow[]>([]);
  const [state, setState] = useState<'loading' | 'ready' | 'pending'>('loading');
  const [error, setError] = useState('');
  const load = useCallback(async () => {
    if (!supabase) { setState('pending'); return; }
    const t = await supabase.from('notification_templates').select('key, channel, title, body, enabled').order('key');
    if (t.error) { setState(missingTable(t.error.message) ? 'pending' : 'ready'); if (!missingTable(t.error.message)) setError(t.error.message); return; }
    setTpl((t.data ?? []) as TemplateRow[]);
    const o = await supabase.from('notification_outbox').select('id, template_key, status, customer_consent, created_at').order('created_at', { ascending: false }).limit(30);
    setOut((o.data ?? []) as OutboxRow[]); setState('ready');
  }, []);
  useEffect(() => { void load(); }, [load]);
  const save = async (row: TemplateRow, patch: Partial<TemplateRow>) => { if (!supabase) return; const { error: e } = await supabase.from('notification_templates').update(patch).eq('key', row.key); if (e) setError(e.message); else await load(); };
  if (state === 'loading') return <Loader2 className="animate-spin" />;
  if (state === 'pending') return <Panel title="Notifications" subtitle="Message templates and the send queue"><StateMessage tone="info">{PENDING4}</StateMessage></Panel>;
  return (
    <Panel title="Notifications" subtitle="Templates are off by default. This website only queues messages; an n8n workflow you review and switch on does the sending.">
      {error ? <div className="mb-4"><StateMessage tone="error">{error}</StateMessage></div> : null}
      <StateMessage tone="info">WhatsApp messages go only through the official WhatsApp Business integration, with authorised credentials and the customer's consent. Until that is set up, nothing is sent.</StateMessage>
      <div className="mt-5 space-y-4">
        {tpl.map((t) => (
          <div key={t.key} className="rounded-xl border border-[#f0ece6] p-4">
            <div className="flex flex-wrap items-center justify-between gap-3"><p className="text-sm font-bold">{t.title} <span className="text-[11px] font-normal text-[#8a8b90]">· {t.channel} · {t.key}</span></p>
              <label className="flex items-center gap-2 text-xs font-bold"><input type="checkbox" checked={t.enabled} onChange={(e) => void save(t, { enabled: e.target.checked })} /> Queue this message</label></div>
            <TextArea rows={2} defaultValue={t.body} aria-label={`Template text for ${t.title}`} onBlur={(e) => { if (e.target.value !== t.body) void save(t, { body: e.target.value }); }} className="mt-3" />
          </div>
        ))}
      </div>
      <p className="detail-label mt-6">Queue (latest 30)</p>
      <ul className="mt-2 divide-y divide-[#f0ece6] text-xs">
        {out.map((o) => <li key={o.id} className="flex justify-between py-2"><span>{o.template_key} · {new Date(o.created_at).toLocaleString('en-IN')}</span><Badge tone="neutral">{o.status}</Badge></li>)}
        {out.length === 0 ? <li className="py-3 text-[#686a70]">Nothing queued.</li> : null}
      </ul>
    </Panel>
  );
}


/* ------------------------------------------------------------------ reviews moderation */
type RevRow = { id: string; target_type: string; target_id: string; rating: number; title: string; body: string; display_name: string; status: string; created_at: string };

export function AdminReviewsSection() {
  const [rows, setRows] = useState<RevRow[]>([]);
  const [state, setState] = useState<'loading' | 'ready' | 'pending' | 'error'>('loading');
  const [error, setError] = useState('');
  const [filter, setFilter] = useState<'pending' | 'approved' | 'hidden' | 'all'>('pending');
  const load = useCallback(async () => {
    if (!supabase) { setState('pending'); return; }
    const { data, error: e } = await supabase.from('reviews').select('id, target_type, target_id, rating, title, body, display_name, status, created_at').order('created_at', { ascending: false }).limit(300);
    if (e) { if (missingTable(e.message)) setState('pending'); else { setState('error'); setError(e.message); } return; }
    setRows((data ?? []) as RevRow[]); setState('ready');
  }, []);
  useEffect(() => { void load(); }, [load]);
  const setStatus = async (id: string, status: string) => { if (!supabase) return; const { error: e } = await supabase.from('reviews').update({ status }).eq('id', id); if (e) setError(e.message); else { setError(''); await load(); } };
  const remove = async (id: string) => { if (!supabase) return; const { error: e } = await supabase.from('reviews').delete().eq('id', id); if (e) setError(e.message); else { setError(''); await load(); } };
  if (state === 'loading') return <Loader2 className="animate-spin" />;
  if (state === 'pending') return <Panel title="Reviews" subtitle="Approve what customers write before it appears on the site."><StateMessage tone="info">{PENDING_V5}</StateMessage></Panel>;
  const shown = rows.filter((r) => filter === 'all' || r.status === filter);
  return (
    <Panel title="Reviews" subtitle="Reviews already received from customers. Customer sign-in is switched off, so no new reviews arrive; only approved ones show publicly." action={<Select aria-label="Filter reviews" value={filter} onChange={(e) => setFilter(e.target.value as typeof filter)}><option value="pending">Waiting for approval</option><option value="approved">Approved</option><option value="hidden">Hidden</option><option value="all">All</option></Select>}>
      {error ? <div className="mb-4"><StateMessage tone="error">{error}</StateMessage></div> : null}
      <div className="divide-y divide-[#f0ece6]">
        {shown.map((r) => (
          <div key={r.id} className="flex flex-wrap items-start gap-4 py-4">
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold">{'★'.repeat(r.rating)}<span className="text-[#d9d2c8]">{'★'.repeat(5 - r.rating)}</span> <span className="ml-2 text-[11px] font-semibold text-[#8a8b90]">{r.target_type}: {r.target_id || 'studio'}</span></p>
              {r.title ? <p className="mt-1 text-sm font-bold">{r.title}</p> : null}
              {r.body ? <p className="mt-1 text-sm leading-6 text-[#4f5157]">{r.body}</p> : null}
              <p className="mt-1 text-[11px] text-[#8a8b90]">{r.display_name} · {new Date(r.created_at).toLocaleDateString('en-IN')}</p>
            </div>
            <Badge tone={r.status === 'approved' ? 'green' : r.status === 'hidden' ? 'muted' : 'coral'}>{r.status}</Badge>
            <div className="flex gap-2">
              {r.status !== 'approved' ? <Button variant="dark" onClick={() => void setStatus(r.id, 'approved')} className="!px-4 !py-2">Approve</Button> : null}
              {r.status !== 'hidden' ? <Button variant="outline" onClick={() => void setStatus(r.id, 'hidden')} className="!px-4 !py-2">Hide</Button> : null}
              <Button variant="outline" onClick={() => void remove(r.id)} className="!px-4 !py-2">Delete</Button>
            </div>
          </div>
        ))}
        {shown.length === 0 ? <p className="py-6 text-sm text-[#686a70]">Nothing here.</p> : null}
      </div>
    </Panel>
  );
}

/* ------------------------------------------------------------------ templates */
type TplRow = { id: string; title: string; category_id: string; business_id: string; description: string; image: string; canva_url: string; status: string; sort_order: number };

export function AdminTemplatesSection() {
  const [rows, setRows] = useState<TplRow[]>([]);
  const [state, setState] = useState<'loading' | 'ready' | 'pending' | 'error'>('loading');
  const [error, setError] = useState('');
  const [draft, setDraft] = useState<TplRow | null>(null);
  const load = useCallback(async () => {
    if (!supabase) { setState('pending'); return; }
    const { data, error: e } = await supabase.from('design_templates').select('id, title, category_id, business_id, description, image, canva_url, status, sort_order').order('sort_order');
    if (e) { if (missingTable(e.message)) setState('pending'); else { setState('error'); setError(e.message); } return; }
    setRows((data ?? []) as TplRow[]); setState('ready');
  }, []);
  useEffect(() => { void load(); }, [load]);
  const save = async (row: TplRow) => { if (!supabase) return; const { error: e } = await supabase.from('design_templates').upsert(row, { onConflict: 'id' }); if (e) { setError(e.message); return; } setDraft(null); setError(''); await load(); };
  const remove = async (id: string) => { if (!supabase) return; const { error: e } = await supabase.from('design_templates').delete().eq('id', id); if (e) setError(e.message); else { setError(''); await load(); } };
  const blank = (): TplRow => ({ id: `tpl-${Math.random().toString(36).slice(2, 8)}`, title: '', category_id: SERVICE_CATEGORIES[0]?.id ?? '', business_id: '', description: '', image: '', canva_url: '', status: 'active', sort_order: rows.length + 1 });
  if (state === 'loading') return <Loader2 className="animate-spin" />;
  if (state === 'pending') return <Panel title="Templates" subtitle="Ready-made designs, sorted by category and business."><StateMessage tone="info">{PENDING_V5}</StateMessage></Panel>;
  const catName = (id: string) => SERVICE_CATEGORIES.find((c) => c.id === id)?.name ?? id;
  const grouped = SERVICE_CATEGORIES.map((c) => ({ c, items: rows.filter((r) => r.category_id === c.id) })).filter((g) => g.items.length);
  return (
    <>
      <Panel title="Templates" subtitle="Add ready-made designs (a Canva link and a picture) under a service category and, if you like, a business type. Customers see active ones on the matching business page." action={<Button variant="dark" onClick={() => setDraft(blank())}><Plus size={15} /> Add template</Button>}>
        {error ? <div className="mb-4"><StateMessage tone="error">{error}</StateMessage></div> : null}
        {grouped.map((g) => (
          <div key={g.c.id} className="mb-6">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#8a8b90]">{g.c.name}</p>
            <div className="mt-2 divide-y divide-[#f0ece6]">
              {g.items.map((r) => (
                <div key={r.id} className="flex flex-wrap items-center gap-4 py-3">
                  <div className="min-w-0 flex-1"><p className="truncate text-sm font-bold">{r.title}</p><p className="text-[11px] text-[#8a8b90]">{catName(r.category_id)}{r.business_id ? ` · ${r.business_id}` : ''}</p></div>
                  <button type="button" role="switch" aria-checked={r.status === 'active'} aria-label={`${r.title} available`} onClick={() => void save({ ...r, status: r.status === 'active' ? 'inactive' : 'active' })} className={`rounded-full px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.12em] ${r.status === 'active' ? 'bg-[#e7f7ee] text-[#1f8a52]' : 'bg-[#f1efeb] text-[#8a8b90]'}`}>{r.status === 'active' ? 'Available' : 'Hidden'}</button>
                  <Button variant="outline" onClick={() => setDraft(r)} className="!px-4 !py-2">Edit</Button>
                  <Button variant="outline" onClick={() => void remove(r.id)} className="!px-4 !py-2">Delete</Button>
                </div>
              ))}
            </div>
          </div>
        ))}
        {rows.length === 0 ? <p className="py-6 text-sm text-[#686a70]">No templates yet. Add your first one.</p> : null}
      </Panel>
      {draft ? (
        <Modal open onClose={() => setDraft(null)} maxWidth="max-w-xl">
          <div className="space-y-5 p-6 sm:p-8">
            <h2 className="font-display text-2xl font-semibold">Template</h2>
            <Field label="Title"><TextInput value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} /></Field>
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="Category"><Select value={draft.category_id} onChange={(e) => setDraft({ ...draft, category_id: e.target.value })}>{SERVICE_CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></Field>
              <Field label="Business type" hint="Optional"><Select value={draft.business_id} onChange={(e) => setDraft({ ...draft, business_id: e.target.value })}><option value="">Any business</option>{BUSINESS_TYPES.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</Select></Field>
            </div>
            <Field label="Description"><TextArea rows={2} value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} /></Field>
            <Field label="Picture link (https)" hint="Use your own work or properly licensed images."><TextInput value={draft.image} onChange={(e) => setDraft({ ...draft, image: e.target.value })} /></Field>
            <Field label="Canva template link (https)"><TextInput value={draft.canva_url} onChange={(e) => setDraft({ ...draft, canva_url: e.target.value })} /></Field>
            <div className="flex justify-end gap-3"><Button variant="outline" onClick={() => setDraft(null)}>Cancel</Button><Button variant="dark" disabled={!draft.title.trim() || (draft.canva_url !== '' && !/^https:\/\/\S+$/.test(draft.canva_url)) || (draft.image !== '' && !/^https:\/\//.test(draft.image))} onClick={() => void save({ ...draft, title: draft.title.trim() })}><Save size={15} /> Save</Button></div>
          </div>
        </Modal>
      ) : null}
    </>
  );
}


/* ------------------------------------------------------------------ payments (read only; money is handled in Razorpay) */
type PayRow = { id: string; order_id: string; provider_order_id: string; provider_payment_id: string | null; amount_paise: number; status: string; refund_status: string; created_at: string };

/** Shows the owner whether Razorpay runs with Live or Test keys (the server says only which, never a key). */
function GatewayStatus() {
  const [s, setS] = useState<{ mode: 'live' | 'test' | 'not-set'; webhook: boolean } | null>(null);
  useEffect(() => {
    if (!supabase) return;
    void supabase.functions.invoke('payments', { body: { action: 'gateway-status' } }).then(({ data }) => { if (data && typeof (data as { mode?: string }).mode === 'string') setS(data as never); });
  }, []);
  if (!s) return null;
  if (s.mode === 'live' && s.webhook) return <div className="mb-4" data-testid="gateway-status"><StateMessage tone="success">Razorpay is in LIVE mode: customers pay real money. Webhook secret is set.</StateMessage></div>;
  if (s.mode === 'live') return <div className="mb-4" data-testid="gateway-status"><StateMessage tone="error">Razorpay is in LIVE mode but RAZORPAY_WEBHOOK_SECRET is not set in Supabase. Payments still confirm on the customer's return, but add the webhook as a backup.</StateMessage></div>;
  if (s.mode === 'test') return <div className="mb-4" data-testid="gateway-status"><StateMessage tone="info">Razorpay is in TEST mode: no real money can be collected. To go live, put the Live RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET and RAZORPAY_WEBHOOK_SECRET in Supabase → Edge Functions → Secrets.</StateMessage></div>;
  return <div className="mb-4" data-testid="gateway-status"><StateMessage tone="error">Razorpay keys are not set in Supabase, so online payment is off.</StateMessage></div>;
}

export function AdminPaymentsSection() {
  const [rows, setRows] = useState<PayRow[]>([]);
  const [state, setState] = useState<'loading' | 'ready' | 'pending'>('loading');
  const [error, setError] = useState('');
  useEffect(() => {
    let live = true;
    void (async () => {
      if (!supabase) { setState('pending'); return; }
      const { data, error: e } = await supabase.from('payments').select('id, order_id, provider_order_id, provider_payment_id, amount_paise, status, refund_status, created_at').order('created_at', { ascending: false }).limit(200);
      if (!live) return;
      if (e) { if (missingTable(e.message)) setState('pending'); else { setError(e.message); setState('ready'); } return; }
      setRows((data ?? []) as PayRow[]); setState('ready');
    })();
    return () => { live = false; };
  }, []);
  if (state === 'loading') return <Loader2 className="animate-spin" />;
  if (state === 'pending') return <Panel title="Payments" subtitle="Razorpay payments for approved quotations"><StateMessage tone="info">{PENDING4}</StateMessage></Panel>;
  return (
    <Panel title="Payments" subtitle="A payment is marked paid only after Razorpay confirms it to the server. Refunds are made in the Razorpay dashboard; their status appears here.">
      <GatewayStatus />
      {error ? <div className="mb-4"><StateMessage tone="error">{error}</StateMessage></div> : null}
      <div className="divide-y divide-[#f0ece6]" data-testid="payments-list">
        {rows.map((p) => (
          <div key={p.id} className="flex flex-wrap items-center gap-4 py-3">
            <div className="min-w-0 flex-1"><p className="text-sm font-bold">{rupees(p.amount_paise / 100)}</p><p className="break-all text-[11px] text-[#8a8b90]">{new Date(p.created_at).toLocaleString()} · Razorpay order {p.provider_order_id}{p.provider_payment_id ? ` · payment ${p.provider_payment_id}` : ''}</p></div>
            <Badge tone={p.status === 'paid' ? 'green' : p.status === 'failed' ? 'dark' : 'neutral'}>{p.status}</Badge>
            {p.refund_status !== 'none' ? <Badge tone="coral">refund {p.refund_status}</Badge> : null}
          </div>
        ))}
        {rows.length === 0 ? <p className="py-6 text-sm text-[#686a70]">No payments yet.</p> : null}
      </div>
    </Panel>
  );
}
