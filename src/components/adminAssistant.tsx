import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Loader2, Plus, RefreshCw, Save, Trash2 } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { Badge, Button, Field, Select, StateMessage, TextArea, TextInput } from '@/components/ui';

/**
 * Admin → AI assistant. Uses the studio user's own session: row level security (is_studio_user) allows these reads and
 * writes. Customers never reach these tables; their chat goes through the chat Edge Function.
 */
type SessionRow = { id: string; status: 'ai' | 'human' | 'closed'; lang: string; customer_name: string; customer_phone: string; enquiry_id: string | null; order_id: string | null; message_count: number; created_at: string; last_active_at: string };
type MsgRow = { id: string; role: 'user' | 'assistant' | 'owner'; content: string; data: { cards?: { id: string; title: string; price: string }[]; payLink?: string; handoff?: boolean; enquiry?: boolean }; created_at: string };
type SettingsRow = { enabled: boolean; model: string; business_instructions: string; max_messages_per_session: number; daily_token_limit: number };
type KnowRow = { id: string; title: string; body: string; status: 'active' | 'inactive'; sort_order: number };
type UsageRow = { day: string; requests: number; input_tokens: number; output_tokens: number };

const missingTable = (m: string) => /relation|does not exist|schema cache|Could not find the table/i.test(m);
const when = (iso: string) => new Date(iso).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
const STATUS_TONE = { ai: 'neutral', human: 'coral', closed: 'muted' } as const;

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

export function AdminAssistantSection() {
  const [tab, setTab] = useState<'chats' | 'settings' | 'numbers'>('chats');
  const [state, setState] = useState<'loading' | 'ready' | 'pending'>('loading');
  const [error, setError] = useState('');
  const [sessions, setSessions] = useState<SessionRow[]>([]);
  const [filter, setFilter] = useState<'all' | 'human' | 'ai' | 'closed'>('all');
  const [openId, setOpenId] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!supabase) { setState('pending'); return; }
    let q = supabase.from('chatbot_sessions').select('id, status, lang, customer_name, customer_phone, enquiry_id, order_id, message_count, created_at, last_active_at').order('last_active_at', { ascending: false }).limit(100);
    if (filter !== 'all') q = q.eq('status', filter);
    const r = await q;
    if (r.error) { if (missingTable(r.error.message)) setState('pending'); else { setError(r.error.message); setState('ready'); } return; }
    setSessions((r.data ?? []) as SessionRow[]); setError(''); setState('ready');
  }, [filter]);
  useEffect(() => { void load(); }, [load]);

  if (state === 'loading') return <Loader2 className="animate-spin" />;
  if (state === 'pending') return <Panel title="AI assistant" subtitle="Website chat"><StateMessage tone="info">The assistant needs migration 013 (chat tables), which is prepared but not applied yet.</StateMessage></Panel>;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2">
        {(['chats', 'settings', 'numbers'] as const).map((t) => (
          <button key={t} type="button" onClick={() => setTab(t)} className={`rounded-full px-4 py-2 text-xs font-bold ${tab === t ? 'bg-[#1e2024] text-white' : 'border border-[#e4ddd4] bg-white'}`}>
            {t === 'chats' ? 'Conversations' : t === 'settings' ? 'Settings & knowledge' : 'Usage'}
          </button>
        ))}
      </div>
      {error ? <StateMessage tone="error">{error}</StateMessage> : null}
      {tab === 'chats' ? (
        <Panel title="Conversations" subtitle="Chats from the website assistant. Take over a chat to answer the customer yourself; the AI stays quiet until you hand it back."
          action={<div className="flex gap-2"><Select value={filter} onChange={(e) => setFilter(e.target.value as typeof filter)} className="!w-auto" aria-label="Filter chats"><option value="all">All chats</option><option value="human">Waiting for the studio</option><option value="ai">With the AI</option><option value="closed">Closed</option></Select><Button variant="outline" onClick={() => void load()} aria-label="Refresh"><RefreshCw size={15} /></Button></div>}>
          {sessions.length === 0 ? <p className="text-sm text-[#8a8b90]">No chats yet.</p> : (
            <ul className="divide-y divide-[#f0ece6]">
              {sessions.map((s) => (
                <li key={s.id} className="py-3">
                  <button type="button" onClick={() => setOpenId(openId === s.id ? null : s.id)} className="flex w-full flex-wrap items-center gap-3 text-left" data-testid="assistant-session">
                    <Badge tone={STATUS_TONE[s.status]}>{s.status === 'human' ? 'studio' : s.status}</Badge>
                    <span className="text-sm font-bold">{s.customer_name || 'Visitor'}</span>
                    {s.customer_phone ? <span className="text-xs text-[#686a70]">{s.customer_phone}</span> : null}
                    <span className="text-xs text-[#8a8b90]">{s.message_count} msg · {s.lang} · {when(s.last_active_at)}</span>
                    {s.enquiry_id ? <Badge tone="green">enquiry</Badge> : null}
                    {s.order_id ? <Badge tone="peach">order</Badge> : null}
                  </button>
                  {openId === s.id ? <Transcript session={s} onChanged={load} /> : null}
                </li>
              ))}
            </ul>
          )}
        </Panel>
      ) : null}
      {tab === 'settings' ? <AssistantSettings /> : null}
      {tab === 'numbers' ? <AssistantUsage /> : null}
    </div>
  );
}

function Transcript({ session, onChanged }: { session: SessionRow; onChanged: () => void | Promise<void> }) {
  const [msgs, setMsgs] = useState<MsgRow[]>([]);
  const [reply, setReply] = useState('');
  const [err, setErr] = useState('');
  const load = useCallback(async () => {
    if (!supabase) return;
    const r = await supabase.from('chatbot_messages').select('id, role, content, data, created_at').eq('session_id', session.id).order('created_at').limit(300);
    if (r.error) setErr(r.error.message); else setMsgs((r.data ?? []) as MsgRow[]);
  }, [session.id]);
  useEffect(() => { void load(); }, [load]);
  const setStatus = async (status: SessionRow['status']) => {
    if (!supabase) return;
    const { error } = await supabase.from('chatbot_sessions').update({ status }).eq('id', session.id);
    if (error) setErr(error.message); else await onChanged();
  };
  const send = async () => {
    if (!supabase || !reply.trim()) return;
    if (session.status !== 'human') { const { error } = await supabase.from('chatbot_sessions').update({ status: 'human' }).eq('id', session.id); if (error) { setErr(error.message); return; } }
    const { error } = await supabase.from('chatbot_messages').insert({ session_id: session.id, role: 'owner', content: reply.trim().slice(0, 4000), data: {} });
    if (error) { setErr(error.message); return; }
    setReply(''); await load(); await onChanged();
  };
  return (
    <div className="mt-3 space-y-3 rounded-xl bg-[#faf8f5] p-4" data-testid="assistant-transcript">
      {err ? <StateMessage tone="error">{err}</StateMessage> : null}
      <div className="max-h-[420px] space-y-2 overflow-y-auto">
        {msgs.map((m) => (
          <div key={m.id} className={`rounded-lg px-3 py-2 text-sm ${m.role === 'user' ? 'bg-white' : m.role === 'owner' ? 'bg-[#fff6ef]' : 'bg-[#eef0f2]'}`}>
            <p className="text-[10px] font-bold uppercase tracking-wide text-[#8a8b90]">{m.role === 'user' ? 'Customer' : m.role === 'owner' ? 'You (studio)' : 'Assistant'} · {when(m.created_at)}</p>
            <p className="whitespace-pre-wrap">{m.content}</p>
            {m.data?.cards?.length ? <p className="mt-1 text-xs text-[#686a70]">Shown: {m.data.cards.map((c) => `${c.title} (${c.price})`).join(', ')}</p> : null}
            {m.data?.payLink ? <p className="mt-1 text-xs font-semibold">Online order created (unpaid until the payment is confirmed; see Orders and Payments).</p> : null}
            {m.data?.enquiry ? <p className="mt-1 text-xs font-semibold">Enquiry saved (see Enquiries).</p> : null}
            {m.data?.handoff ? <p className="mt-1 text-xs font-semibold text-[#df3453]">Customer was offered the studio / WhatsApp.</p> : null}
          </div>
        ))}
        {msgs.length === 0 ? <p className="text-xs text-[#8a8b90]">No messages.</p> : null}
      </div>
      <TextArea rows={2} value={reply} onChange={(e) => setReply(e.target.value)} placeholder="Write a reply to the customer (they see it in the chat)" aria-label="Reply to the customer" />
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => void send()} disabled={!reply.trim()}>Send reply</Button>
        {session.status !== 'human' ? <Button variant="outline" onClick={() => void setStatus('human')}>Take over</Button> : <Button variant="outline" onClick={() => void setStatus('ai')}>Hand back to AI</Button>}
        {session.status !== 'closed' ? <Button variant="outline" onClick={() => void setStatus('closed')}>Close chat</Button> : null}
        <Button variant="outline" onClick={() => void load()}>Refresh</Button>
      </div>
    </div>
  );
}

function AssistantSettings() {
  const [s, setS] = useState<SettingsRow | null>(null);
  const [know, setKnow] = useState<KnowRow[]>([]);
  const [note, setNote] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const [draft, setDraft] = useState({ title: '', body: '' });
  const load = useCallback(async () => {
    if (!supabase) return;
    const a = await supabase.from('chatbot_settings').select('enabled, model, business_instructions, max_messages_per_session, daily_token_limit').eq('id', 'default').maybeSingle();
    if (a.error) { setNote({ tone: 'error', text: a.error.message }); return; }
    setS(a.data as SettingsRow | null);
    const k = await supabase.from('chatbot_knowledge').select('id, title, body, status, sort_order').order('sort_order').order('created_at');
    if (!k.error) setKnow((k.data ?? []) as KnowRow[]);
  }, []);
  useEffect(() => { void load(); }, [load]);
  const save = async () => {
    if (!supabase || !s) return;
    const { error } = await supabase.from('chatbot_settings').update({ ...s, updated_at: new Date().toISOString() }).eq('id', 'default');
    setNote(error ? { tone: 'error', text: error.message } : { tone: 'success', text: s.enabled ? 'Saved. The assistant is ON for customers.' : 'Saved. The assistant is OFF; customers see the WhatsApp button instead.' });
  };
  const addKnow = async () => {
    if (!supabase || !draft.title.trim()) return;
    const { error } = await supabase.from('chatbot_knowledge').insert({ title: draft.title.trim(), body: draft.body.trim(), sort_order: know.length });
    if (error) setNote({ tone: 'error', text: error.message }); else { setDraft({ title: '', body: '' }); await load(); }
  };
  const updKnow = async (id: string, patch: Partial<KnowRow>) => { if (!supabase) return; const { error } = await supabase.from('chatbot_knowledge').update({ ...patch, updated_at: new Date().toISOString() }).eq('id', id); if (error) setNote({ tone: 'error', text: error.message }); else await load(); };
  const delKnow = async (id: string) => { if (!supabase || !window.confirm('Delete this fact? The assistant will stop using it.')) return; const { error } = await supabase.from('chatbot_knowledge').delete().eq('id', id); if (error) setNote({ tone: 'error', text: error.message }); else await load(); };
  if (!s) return note ? <StateMessage tone="error">{note.text}</StateMessage> : <Loader2 className="animate-spin" />;
  return (
    <div className="space-y-5">
      <Panel title="Assistant settings" subtitle="The Claude API key is set only in Supabase (Edge Functions → Secrets → ANTHROPIC_API_KEY), never here.">
        <div className="space-y-4">
          <label className="flex items-center gap-3 text-sm font-bold"><input type="checkbox" checked={s.enabled} onChange={(e) => setS({ ...s, enabled: e.target.checked })} data-testid="assistant-enabled" /> Show the AI assistant to customers</label>
          <Field label="Model" hint="Haiku is the cheapest; Sonnet and Opus give richer answers at a higher cost per chat.">
            <Select value={s.model} onChange={(e) => setS({ ...s, model: e.target.value })}>
              <option value="claude-haiku-5-5">Claude Haiku 5.5 (lowest cost)</option>
              <option value="claude-sonnet-5-5">Claude Sonnet 5.5</option>
              <option value="claude-opus-5-5">Claude Opus 5.5 (highest quality)</option>
            </Select>
          </Field>
          <Field label="Business instructions" hint="How the assistant should talk and what it should know about your studio: opening hours, pickup, payment arrangements, what to recommend. Write only facts you are sure of. Up to 4000 characters.">
            <TextArea rows={7} maxLength={4000} value={s.business_instructions} onChange={(e) => setS({ ...s, business_instructions: e.target.value })} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Messages per chat (limit)"><TextInput type="number" min={5} max={500} value={s.max_messages_per_session} onChange={(e) => setS({ ...s, max_messages_per_session: Math.max(5, Math.min(500, Number(e.target.value) || 5)) })} /></Field>
            <Field label="Tokens per day (cost ceiling)" hint="When reached, the assistant points customers to WhatsApp until tomorrow (UTC)."><TextInput type="number" min={10000} max={100000000} step={10000} value={s.daily_token_limit} onChange={(e) => setS({ ...s, daily_token_limit: Math.max(10000, Math.min(100000000, Number(e.target.value) || 10000)) })} /></Field>
          </div>
          <Button onClick={() => void save()}><Save size={15} /> Save settings</Button>
          {note ? <StateMessage tone={note.tone}>{note.text}</StateMessage> : null}
        </div>
      </Panel>
      <Panel title="Studio facts" subtitle="Short facts the assistant may use in answers (for example pickup, payment options, turnaround you are sure of). Inactive facts are ignored.">
        <div className="space-y-3">
          {know.map((k) => (
            <div key={k.id} className="rounded-xl border border-[#f0ece6] p-3">
              <div className="flex flex-wrap items-center gap-2">
                <TextInput defaultValue={k.title} onBlur={(e) => { if (e.target.value.trim() && e.target.value !== k.title) void updKnow(k.id, { title: e.target.value.trim() }); }} className="flex-1" aria-label="Fact title" />
                <Select value={k.status} onChange={(e) => void updKnow(k.id, { status: e.target.value as KnowRow['status'] })} className="!w-auto" aria-label="Fact status"><option value="active">active</option><option value="inactive">inactive</option></Select>
                <Button variant="outline" onClick={() => void delKnow(k.id)} aria-label="Delete fact"><Trash2 size={14} /></Button>
              </div>
              <TextArea rows={2} defaultValue={k.body} onBlur={(e) => { if (e.target.value !== k.body) void updKnow(k.id, { body: e.target.value }); }} className="mt-2" aria-label="Fact text" />
            </div>
          ))}
          <div className="rounded-xl border border-dashed border-[#e4ddd4] p-3">
            <TextInput placeholder="Title, e.g. Pickup" value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} aria-label="New fact title" />
            <TextArea rows={2} placeholder="The fact, e.g. Orders are picked up at the studio." value={draft.body} onChange={(e) => setDraft({ ...draft, body: e.target.value })} className="mt-2" aria-label="New fact text" />
            <Button variant="outline" className="mt-2" onClick={() => void addKnow()} disabled={!draft.title.trim()}><Plus size={14} /> Add fact</Button>
          </div>
        </div>
      </Panel>
    </div>
  );
}

function AssistantUsage() {
  const [usage, setUsage] = useState<UsageRow[]>([]);
  const [counts, setCounts] = useState<{ chats: number; enquiries: number; orders: number; handoffs: number } | null>(null);
  useEffect(() => {
    if (!supabase) return;
    const db = supabase;
    const since = new Date(Date.now() - 30 * 86400_000).toISOString();
    void (async () => {
      const u = await db.from('chatbot_usage').select('day, requests, input_tokens, output_tokens').order('day', { ascending: false }).limit(30);
      setUsage((u.data ?? []) as UsageRow[]);
      const count = async (type: string) => { const r = await db.from('chatbot_events').select('id', { count: 'exact', head: true }).eq('type', type).gte('created_at', since); return r.count ?? 0; };
      const [chats, enquiries, orders, handoffs] = await Promise.all([count('session_started'), count('enquiry_created'), count('checkout_created'), count('handoff')]);
      setCounts({ chats, enquiries, orders, handoffs });
    })();
  }, []);
  return (
    <Panel title="Usage" subtitle="Last 30 days. Token counts decide the Claude API cost (see your Anthropic console for the bill).">
      {counts ? (
        <div className="grid gap-3 sm:grid-cols-4">
          {[['Chats started', counts.chats], ['Enquiries from chat', counts.enquiries], ['Online orders from chat', counts.orders], ['Passed to studio', counts.handoffs]].map(([label, n]) => (
            <div key={String(label)} className="rounded-xl border border-[#f0ece6] p-4"><p className="text-2xl font-bold">{n}</p><p className="text-xs text-[#686a70]">{label}</p></div>
          ))}
        </div>
      ) : <Loader2 className="animate-spin" />}
      <table className="mt-5 w-full text-left text-xs">
        <thead><tr className="text-[#8a8b90]"><th className="py-2">Day (UTC)</th><th>Answers</th><th>Input tokens</th><th>Output tokens</th></tr></thead>
        <tbody className="divide-y divide-[#f0ece6]">
          {usage.map((u) => <tr key={u.day}><td className="py-2">{u.day}</td><td>{u.requests}</td><td>{Number(u.input_tokens).toLocaleString('en-IN')}</td><td>{Number(u.output_tokens).toLocaleString('en-IN')}</td></tr>)}
          {usage.length === 0 ? <tr><td colSpan={4} className="py-3 text-[#686a70]">No usage yet.</td></tr> : null}
        </tbody>
      </table>
    </Panel>
  );
}
