import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Loader2, Plus, Save } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { canvaApi, CanvaCallError, REQUIRED_SECRETS, CALLBACK_PATH } from '@/lib/canva';
import { SERVICES, SERVICE_CATEGORIES } from '@/data/services';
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
    const b = await supabase.from('services').upsert(SERVICES.map((s) => ({ id: s.id, category_id: s.categoryId, title: s.title, description: s.description, image: '', price_from: null, price_note: '', canva_spec: s.canva, status: s.status, sort_order: s.sortOrder })), { onConflict: 'id', ignoreDuplicates: true });
    if (b.error) { setError(b.error.message); return; }
    await load();
  };

  const blank = (): SvcRow => ({ id: `svc-${Math.random().toString(36).slice(2, 8)}`, category_id: cats[0]?.id ?? '', title: '', description: '', image: '', price_from: null, price_note: '', status: 'active', sort_order: rows.length + 1 });

  if (state === 'loading') return <Loader2 className="animate-spin" />;
  if (state === 'pending') return <Panel title="Services" subtitle="Service catalogue and prices"><StateMessage tone="info">{PENDING}</StateMessage></Panel>;
  return (
    <>
      <Panel title="Services" subtitle="Prices are never invented: leave the price empty to show 'Request a quote'." action={<div className="flex gap-2">{rows.length === 0 ? <Button variant="outline" onClick={() => void seed()}>Add the standard services</Button> : null}<Button variant="dark" onClick={() => setDraft(blank())} disabled={!cats.length}><Plus size={15} /> Add service</Button></div>}>
        {error ? <div className="mb-4"><StateMessage tone="error">{error}</StateMessage></div> : null}
        {state === 'error' ? null : (
          <div className="divide-y divide-[#f0ece6]">
            {rows.map((s) => (
              <div key={s.id} className="flex flex-wrap items-center gap-4 py-3">
                <div className="min-w-0 flex-1"><p className="truncate text-sm font-bold">{s.title}</p><p className="text-[11px] text-[#8a8b90]">{cats.find((c) => c.id === s.category_id)?.name} · {s.price_from ? `From ₹${s.price_from}` : 'Request a quote'}</p></div>
                <Badge tone={s.status === 'active' ? 'green' : 'muted'}>{s.status === 'active' ? 'Active' : 'Inactive'}</Badge>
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
              <Field label="Starting price in rupees" hint="Empty = Request a quote"><TextInput inputMode="decimal" value={draft.price_from ?? ''} onChange={(e) => { const v = e.target.value.replace(/[^\d.]/g, ''); setDraft({ ...draft, price_from: v === '' ? null : Number(v) }); }} /></Field>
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
const ORDER_STATUSES = ['new', 'in_design', 'proof_sent', 'approved', 'printing', 'ready', 'delivered', 'cancelled'];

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
              <Select aria-label="Order status" value={o.status} onChange={(e) => void setStatus(o.id, e.target.value)} className="!w-auto !py-2 text-xs">{ORDER_STATUSES.map((s) => <option key={s} value={s}>{s.replace('_', ' ')}</option>)}</Select>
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

/* ------------------------------------------------------------------ canva status */
export function AdminCanvaSection() {
  const [info, setInfo] = useState<Awaited<ReturnType<typeof canvaApi.adminStatus>> | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let live = true;
    canvaApi.adminStatus().then((r) => { if (live) setInfo(r); }).catch((e) => { if (live) setError(e instanceof CanvaCallError ? (e.code === 'not-deployed' ? 'The canva Edge Function is not deployed yet.' : e.message) : 'Could not check the Canva service.'); }).finally(() => { if (live) setLoading(false); });
    return () => { live = false; };
  }, []);
  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://shrishti-creation.vercel.app';
  return (
    <Panel title="Canva integration" subtitle="Status of the official Canva Connect integration. Secrets are never shown here.">
      {loading ? <Loader2 className="animate-spin" /> : null}
      {error ? <StateMessage tone="error">{error}</StateMessage> : null}
      {info ? (
        <div className="space-y-4 text-sm" data-testid="canva-admin-status">
          <p><Badge tone={info.configured ? 'green' : 'muted'}>{info.configured ? 'Configured' : 'Pending: credentials missing'}</Badge></p>
          <p className="text-[#686a70]">Connected customers: <b>{info.connections}</b> · Saved Canva designs: <b>{info.designs}</b></p>
          {info.redirectUri ? <p className="text-[#686a70]">Redirect URL in use: <code className="rounded bg-[#f5f1eb] px-1.5 py-0.5 text-xs">{info.redirectUri}</code></p> : null}
        </div>
      ) : null}
      <div className="mt-6 rounded-xl bg-[#faf8f5] p-4 text-sm leading-6 text-[#686a70]">
        <p className="font-bold text-[#1e2024]">To switch the integration on</p>
        <ol className="mt-2 list-decimal space-y-1 pl-5">
          <li>Create an integration in the Canva developer portal and enable the scopes profile:read, design:meta:read, design:content:read and design:content:write.</li>
          <li>Register exactly this redirect URL: <code className="rounded bg-white px-1 text-xs">{origin}{CALLBACK_PATH}</code></li>
          <li>In the Supabase dashboard, add these Edge Function secrets (never in chat or GitHub): {REQUIRED_SECRETS.join(', ')}.</li>
          <li>Deploy the <code>canva</code> function after the studio approves it.</li>
        </ol>
      </div>
    </Panel>
  );
}
