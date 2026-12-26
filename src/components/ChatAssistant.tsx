import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { Bot, Minus, Plus, Send, ShoppingBag, Trash2, X } from 'lucide-react';
import { useLang } from '@/lib/i18n';
import { Link } from '@/lib/router';
import { useCatalog } from '@/lib/store';
import { whatsappLink } from '@/lib/whatsapp';
import { HINDI_SERVICE_TITLES } from '@/data/hindiCatalogue';
import { ChatError, chatAvailable, chatEnabled, chatCart, chatCheckout, chatEnquiry, chatHistory, readChatToken, sendChat, type ChatCard, type ChatCart, type ChatMessage, type ChatReply } from '@/lib/chat';

const SUGGESTIONS = ['I need visiting cards for my shop', 'Show me wedding card designs', 'What does a flex banner cost?', 'I want a logo for my business'];

/** Floating AI shopping assistant. Everything it says about products and prices comes from the studio's database via the chat function. */
export function ChatAssistant() {
  const { tr, lang } = useLang();
  const { database } = useCatalog();
  const settings = database.settings;
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [cart, setCart] = useState<ChatCart | null>(null);
  const [status, setStatus] = useState<'ai' | 'human' | 'closed'>('ai');
  const [offline, setOffline] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ message: string; retry?: () => void } | null>(null);
  const [form, setForm] = useState<null | 'checkout' | 'enquiry'>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [loaded, setLoaded] = useState(false);
  // The button appears only while the studio has the assistant switched on (or a chat is already in progress).
  const [enabled, setEnabled] = useState<boolean>(() => readChatToken() !== null);
  // The site asks the chat function once per tab (cached 5 minutes) whether the studio has the assistant on and an AI key set.
  // A build with VITE_CHAT_ASSISTANT=off never asks, so the button stays away entirely.
  useEffect(() => {
    if (import.meta.env.VITE_CHAT_ASSISTANT === 'off' && !readChatToken()) return undefined;
    let live = true; void chatEnabled().then((v) => { if (live && v) setEnabled(true); }); return () => { live = false; };
  }, []);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const apply = useCallback((r: ChatReply, append = true) => {
    if (r.offline) { setOffline(r.message ?? ''); return; }
    setOffline(null);
    if (r.messages) setMessages((prev) => { const seen = new Set(prev.map((m) => m.id)); const add = r.messages!.filter((m) => !seen.has(m.id)); return append ? [...prev, ...add] : r.messages!; });
    if (r.cart) setCart(r.cart);
    if (r.status) setStatus(r.status);
    setNotice(r.notice ?? null);
  }, []);

  // Load an earlier conversation the first time the panel opens.
  useEffect(() => {
    if (!open || loaded) return;
    setLoaded(true);
    if (!readChatToken()) return;
    chatHistory().then((r) => apply(r, false)).catch(() => { /* a fresh chat starts on the next message */ });
  }, [open, loaded, apply]);

  // While the studio team has the chat, look for their replies.
  useEffect(() => {
    if (!open || status !== 'human') return undefined;
    const id = window.setInterval(() => {
      const last = messages[messages.length - 1]?.createdAt;
      chatHistory(last).then((r) => apply(r)).catch(() => undefined);
    }, 15_000);
    return () => window.clearInterval(id);
  }, [open, status, messages, apply]);

  useEffect(() => { listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' }); }, [messages, busy, form]);
  useEffect(() => { if (open) window.setTimeout(() => inputRef.current?.focus(), 50); }, [open]);
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const fail = (e: unknown, retry?: () => void) => setError({ message: e instanceof ChatError ? tr(e.message) : tr('Something went wrong. Please try again.'), retry });

  const send = async (raw: string) => {
    const message = raw.trim();
    if (!message || busy) return;
    setText(''); setError(null); setBusy(true);
    const pending: ChatMessage = { id: `local-${Date.now()}`, role: 'user', content: message, createdAt: new Date().toISOString(), cards: [], payLink: null, handoff: false, enquiry: false };
    setMessages((prev) => [...prev, pending]);
    try {
      const r = await sendChat(message, lang);
      setMessages((prev) => prev.filter((m) => m.id !== pending.id));
      apply(r);
    } catch (e) {
      setMessages((prev) => prev.filter((m) => m.id !== pending.id));
      setText(message);
      fail(e, () => void send(message));
    } finally { setBusy(false); }
  };

  const changeCart = async (op: 'add' | 'set' | 'remove', id: string, qty = 1) => {
    setError(null);
    try { apply(await chatCart(op, id, qty)); if (op === 'add') setCartOpen(true); } catch (e) { fail(e); }
  };

  if (!chatAvailable() || (!enabled && !open)) return null;
  const titleOf = (c: { id: string; title: string }) => (lang === 'hi' ? HINDI_SERVICE_TITLES[c.title] ?? c.title : c.title);
  const priceText = (p: string) => (p === 'Price on request' ? tr('Price on request') : p.startsWith('From Rs ') ? tr('From {price}', { price: `₹${p.slice(8)}` }) : p.replace(/^Rs /, '₹'));
  const wa = whatsappLink(settings, 'Hello Shrishti Creation Point, I was chatting with the website assistant.');

  return (
    <>
      {!open ? (
        <button type="button" onClick={() => setOpen(true)} aria-label={tr('Open the shopping assistant')} data-testid="chat-launcher"
          className="fixed bottom-[76px] right-5 z-30 flex items-center gap-2 rounded-full bg-[#1e2024] px-4 py-3 text-sm font-bold text-white shadow-[0_14px_35px_rgba(30,32,36,0.28)] transition hover:-translate-y-1 sm:bottom-[92px] sm:right-7">
          <Bot size={19} />
          <span className="hidden sm:inline">{tr('Ask our assistant')}</span>
        </button>
      ) : null}

      {open ? (
        <section role="dialog" aria-label={tr('Shopping assistant')} data-testid="chat-panel"
          className="fixed inset-0 z-50 flex flex-col bg-[#fbfaf8] sm:inset-auto sm:bottom-6 sm:right-6 sm:h-[min(640px,calc(100vh-3rem))] sm:w-[390px] sm:overflow-hidden sm:rounded-[1.5rem] sm:border sm:border-[#e4ddd4] sm:shadow-[0_30px_80px_rgba(30,32,36,0.22)]">
          <header className="flex items-center gap-3 border-b border-[#ebe5de] bg-white px-4 py-3">
            <span className="grid h-9 w-9 place-items-center rounded-full bg-[#1e2024] text-white"><Bot size={18} /></span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold">{tr('Shrishti assistant')}</p>
              <p className="truncate text-[11px] text-[#6b6f76]">{status === 'human' ? tr('The studio team has this chat') : tr('AI help in Hindi or English · prices from our catalogue')}</p>
            </div>
            <button type="button" onClick={() => setOpen(false)} aria-label={tr('Close')} className="grid h-10 w-10 place-items-center rounded-full hover:bg-[#f1ece6]"><X size={18} /></button>
          </header>

          <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto px-4 py-4" data-testid="chat-messages">
            <Bubble role="assistant" label={null}>{tr('Namaste! I can help you choose a design or printing service, check prices, and send your order to the studio. What do you need?')}</Bubble>
            {messages.length === 0 && !offline ? (
              <div className="flex flex-wrap gap-2">
                {SUGGESTIONS.map((s) => <button key={s} type="button" onClick={() => void send(tr(s))} className="rounded-full border border-[#e4ddd4] bg-white px-3 py-2 text-left text-xs font-semibold hover:border-[#1e2024]">{tr(s)}</button>)}
              </div>
            ) : null}

            {messages.map((m) => (
              <div key={m.id} className="space-y-2">
                <Bubble role={m.role} label={m.role === 'owner' ? tr('Studio') : null}>{m.content}</Bubble>
                {m.cards.length ? (
                  <div className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-1" data-testid="chat-cards">
                    {m.cards.map((c) => <ProductCard key={c.id} card={c} title={titleOf(c)} price={priceText(c.price)} onAdd={() => void changeCart('add', c.id, 1)} onView={() => setOpen(window.innerWidth >= 640)} tr={tr} />)}
                  </div>
                ) : null}
                {m.payLink ? <span data-testid="chat-pay" className="inline-flex"><Link to={m.payLink} className="inline-flex rounded-full bg-[#1e2024] px-5 py-3 text-sm font-bold text-white">{tr('Pay now')}</Link></span> : null}
                {m.enquiry ? <p className="rounded-xl bg-[#eef7ef] px-3 py-2 text-xs font-semibold text-[#24603a]">{tr('Enquiry sent to the studio.')}</p> : null}
                {m.handoff ? <a href={wa} target="_blank" rel="noreferrer" className="inline-flex rounded-full bg-[#25d366] px-4 py-2.5 text-xs font-bold text-white">{tr('WhatsApp the studio')}</a> : null}
              </div>
            ))}

            {busy ? <div className="flex gap-1 px-2 py-2" aria-label={tr('Assistant is typing')} data-testid="chat-typing">{[0, 1, 2].map((i) => <span key={i} className="h-2 w-2 animate-bounce rounded-full bg-[#9a9ea5]" style={{ animationDelay: `${i * 120}ms` }} />)}</div> : null}
            {offline !== null ? (
              <div className="space-y-2 rounded-xl border border-[#e4ddd4] bg-white p-3 text-sm">
                <p>{tr(offline || 'The chat assistant is offline right now.')}</p>
                <a href={wa} target="_blank" rel="noreferrer" className="inline-flex rounded-full bg-[#25d366] px-4 py-2.5 text-xs font-bold text-white">{tr('WhatsApp the studio')}</a>
              </div>
            ) : null}
            {notice ? <p className="text-center text-xs text-[#6b6f76]">{notice}</p> : null}
            {form ? <CustomerForm kind={form} tr={tr} lang={lang} onCancel={() => setForm(null)} onDone={(r) => { apply(r); setForm(null); setCartOpen(false); }} onError={(e) => fail(e)} /> : null}
            {error ? (
              <div className="flex items-center justify-between gap-3 rounded-xl bg-[#fdeeee] px-3 py-2 text-xs text-[#8a2a2a]" role="alert">
                <span>{error.message}</span>
                {error.retry ? <button type="button" onClick={error.retry} className="shrink-0 rounded-full border border-current px-3 py-1.5 font-bold">{tr('Try again')}</button> : null}
              </div>
            ) : null}
          </div>

          {cart && cart.lines.length ? (
            <div className="border-t border-[#ebe5de] bg-white px-4 py-2" data-testid="chat-cart">
              <button type="button" onClick={() => setCartOpen((v) => !v)} className="flex w-full items-center gap-2 py-1.5 text-left text-xs font-bold">
                <ShoppingBag size={15} />
                <span className="flex-1">{tr('Cart: {n} item(s)', { n: cart.itemCount })}{cart.onlineTotal > 0 ? ` · ₹${cart.onlineTotal.toLocaleString('en-IN')}` : ''}</span>
                <span className="text-[#6b6f76]">{cartOpen ? tr('Hide') : tr('Show')}</span>
              </button>
              {cartOpen ? (
                <div className="space-y-2 pb-2">
                  {cart.lines.map((l) => (
                    <div key={l.serviceId} className="flex items-center gap-2 text-xs">
                      <span className="min-w-0 flex-1 truncate font-semibold">{titleOf({ id: l.serviceId, title: l.title })}</span>
                      <span className="text-[#6b6f76]">{l.lineTotal !== null ? `₹${l.lineTotal.toLocaleString('en-IN')}` : tr('Price on request')}</span>
                      <button type="button" aria-label={tr('Less')} onClick={() => void (l.quantity > 1 ? changeCart('set', l.serviceId, l.quantity - 1) : changeCart('remove', l.serviceId))} className="grid h-8 w-8 place-items-center rounded-full border border-[#e4ddd4]"><Minus size={13} /></button>
                      <span className="w-6 text-center font-bold">{l.quantity}</span>
                      <button type="button" aria-label={tr('More')} onClick={() => void changeCart('set', l.serviceId, Math.min(1000, l.quantity + 1))} className="grid h-8 w-8 place-items-center rounded-full border border-[#e4ddd4]"><Plus size={13} /></button>
                      <button type="button" aria-label={tr('Remove')} onClick={() => void changeCart('remove', l.serviceId)} className="grid h-8 w-8 place-items-center rounded-full text-[#8a2a2a]"><Trash2 size={13} /></button>
                    </div>
                  ))}
                  <div className="flex flex-wrap gap-2 pt-1">
                    {cart.allBuyOnline ? <button type="button" onClick={() => setForm('checkout')} className="rounded-full bg-[#1e2024] px-4 py-2.5 text-xs font-bold text-white">{tr('Buy online')}</button> : null}
                    <button type="button" onClick={() => setForm('enquiry')} className="rounded-full border border-[#1e2024] px-4 py-2.5 text-xs font-bold">{tr('Send as enquiry')}</button>
                  </div>
                  {!cart.allBuyOnline ? <p className="text-[11px] text-[#6b6f76]">{tr('Some items have no fixed price yet, so the studio will confirm the price after your enquiry.')}</p> : null}
                </div>
              ) : null}
            </div>
          ) : null}

          <form onSubmit={(e) => { e.preventDefault(); void send(text); }} className="flex items-center gap-2 border-t border-[#ebe5de] bg-white px-3 py-3">
            <input ref={inputRef} value={text} onChange={(e) => setText(e.target.value)} maxLength={1000} disabled={offline !== null} placeholder={tr('Type your question…')} aria-label={tr('Your message')}
              className="min-w-0 flex-1 rounded-full border border-[#e4ddd4] bg-[#fbfaf8] px-4 py-3 text-sm outline-none focus:border-[#1e2024]" data-testid="chat-input" />
            <button type="submit" disabled={busy || !text.trim() || offline !== null} aria-label={tr('Send')} className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[#1e2024] text-white disabled:opacity-40"><Send size={17} /></button>
          </form>
        </section>
      ) : null}
    </>
  );
}

function Bubble({ role, label, children }: { role: ChatMessage['role']; label: string | null; children: string }) {
  const mine = role === 'user';
  return (
    <div className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
      <div className={`max-w-[85%] whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${mine ? 'rounded-br-md bg-[#1e2024] text-white' : role === 'owner' ? 'rounded-bl-md border border-[#ffac70] bg-[#fff6ef]' : 'rounded-bl-md border border-[#ebe5de] bg-white'}`}>
        {label ? <span className="mb-1 block text-[10px] font-bold uppercase tracking-wide text-[#b8611f]">{label}</span> : null}
        {children}
      </div>
    </div>
  );
}

function ProductCard({ card, title, price, onAdd, onView, tr }: { card: ChatCard; title: string; price: string; onAdd: () => void; onView: () => void; tr: (t: string) => string }) {
  return (
    <div className="w-44 shrink-0 snap-start overflow-hidden rounded-2xl border border-[#ebe5de] bg-white" data-testid="chat-card">
      <div className="aspect-[4/3] bg-[#f1ece6]">{card.image ? <img src={card.image} alt="" loading="lazy" className="h-full w-full object-cover" onError={(e) => { e.currentTarget.style.visibility = 'hidden'; }} /> : null}</div>
      <div className="space-y-1.5 p-3">
        <p className="line-clamp-2 text-xs font-bold leading-snug">{title}</p>
        <p className="text-xs text-[#6b6f76]">{price}</p>
        <div className="flex gap-1.5 pt-1">
          <button type="button" onClick={onAdd} className="flex-1 rounded-full bg-[#1e2024] px-2 py-2 text-[11px] font-bold text-white">{tr('Add')}</button>
          <Link to={`/services/${card.category}/${card.id}`} className="flex-1 rounded-full border border-[#e4ddd4] px-2 py-2 text-center text-[11px] font-bold" onNavigate={onView}>{tr('View')}</Link>
        </div>
      </div>
    </div>
  );
}

function CustomerForm({ kind, tr, lang, onCancel, onDone, onError }: { kind: 'checkout' | 'enquiry'; tr: (t: string) => string; lang: string; onCancel: () => void; onDone: (r: ChatReply) => void; onError: (e: unknown) => void }) {
  const [name, setName] = useState(''); const [phone, setPhone] = useState(''); const [details, setDetails] = useState(''); const [website, setWebsite] = useState(''); const [sending, setSending] = useState(false);
  const digits = phone.replace(/\D/g, '').length;
  const valid = name.trim().length >= 2 && digits >= 10 && digits <= 15;
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!valid || sending) return;
    setSending(true);
    try { onDone(kind === 'checkout' ? await chatCheckout(name.trim(), phone.trim(), website, lang) : await chatEnquiry(name.trim(), phone.trim(), details.trim(), website, lang)); } catch (err) { onError(err); } finally { setSending(false); }
  };
  const field = 'w-full rounded-xl border border-[#e4ddd4] bg-white px-3 py-2.5 text-sm outline-none focus:border-[#1e2024]';
  return (
    <form onSubmit={submit} className="space-y-2 rounded-2xl border border-[#e4ddd4] bg-white p-3" data-testid="chat-form">
      <p className="text-sm font-bold">{kind === 'checkout' ? tr('Your details for the order') : tr('Your details for the enquiry')}</p>
      <label className="block text-xs font-semibold">{tr('Name')}<input value={name} onChange={(e) => setName(e.target.value)} maxLength={120} required className={`${field} mt-1`} autoComplete="name" /></label>
      <label className="block text-xs font-semibold">{tr('Phone (WhatsApp)')}<input value={phone} onChange={(e) => setPhone(e.target.value)} maxLength={20} required inputMode="tel" className={`${field} mt-1`} autoComplete="tel" /></label>
      {kind === 'enquiry' ? <label className="block text-xs font-semibold">{tr('Anything the studio should know (size, text, deadline)')}<textarea value={details} onChange={(e) => setDetails(e.target.value)} maxLength={1500} rows={3} className={`${field} mt-1`} /></label> : null}
      <input value={website} onChange={(e) => setWebsite(e.target.value)} tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" name="website" />
      <p className="text-[11px] text-[#6b6f76]">{kind === 'checkout' ? tr('You will get a secure payment link. The order counts as paid only after the payment is confirmed.') : tr('The studio will contact you on this number to confirm price, design and pickup.')}</p>
      <div className="flex gap-2">
        <button type="submit" disabled={!valid || sending} className="rounded-full bg-[#1e2024] px-4 py-2.5 text-xs font-bold text-white disabled:opacity-40">{sending ? tr('Sending…') : kind === 'checkout' ? tr('Create order') : tr('Send enquiry')}</button>
        <button type="button" onClick={onCancel} className="rounded-full border border-[#e4ddd4] px-4 py-2.5 text-xs font-bold">{tr('Cancel')}</button>
      </div>
    </form>
  );
}
