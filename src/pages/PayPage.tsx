import { useEffect, useRef, useState } from 'react';
import { Check, Loader2, MessageCircle } from 'lucide-react';
import { useCatalog } from '@/lib/store';
import { getQuote, pay, PayError, type QuoteView } from '@/lib/payments';
import { whatsappLink } from '@/lib/whatsapp';
import { Container, Eyebrow, LinkButton, Section, StateMessage } from '@/components/ui';

const rupees = (n: number) => `₹${Number(n).toLocaleString('en-IN')}`;
const ORDER_LABEL: Record<string, string> = { enquiry_received: 'Enquiry received', awaiting_quotation: 'Awaiting quotation', awaiting_confirmation: 'Awaiting your confirmation', confirmed: 'Confirmed', design_in_progress: 'Design in progress', awaiting_customer_approval: 'Waiting for your approval', ready_for_printing: 'Ready for printing', completed: 'Completed', cancelled: 'Cancelled' };

/** Private quotation and payment page, reached from the link the studio sends. No account, no login. */
export default function PayPage({ token }: { token: string }) {
  const { database } = useCatalog();
  const [view, setView] = useState<QuoteView | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ tone: 'info' | 'error' | 'success'; text: string } | null>(null);
  const busyRef = useRef(false);

  const load = async () => {
    try { setView(await getQuote(token)); setState('ready'); }
    catch (e) { setMessage(e instanceof PayError ? e.message : 'We could not load this page.'); setState('error'); }
  };
  useEffect(() => { void load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [token]);

  const onPay = async () => {
    if (busyRef.current || !view) return;
    busyRef.current = true; setBusy(true); setNotice(null);
    try {
      const result = await pay(token, { name: view.quote.customer_name });
      if (result === 'paid') setNotice({ tone: 'success', text: 'Payment received. Thank you!' });
      else if (result === 'pending') setNotice({ tone: 'info', text: 'Your payment is being confirmed. This page updates when the bank confirms it; you do not need to pay again.' });
      else setNotice({ tone: 'info', text: 'Payment was cancelled. You were not charged. You can try again whenever you are ready.' });
      await load();
    } catch (e) { setNotice({ tone: 'error', text: e instanceof PayError ? e.message : 'The payment could not be completed. Please try again.' }); }
    finally { busyRef.current = false; setBusy(false); }
  };

  if (state === 'loading') return <Section className="py-24"><Container className="flex justify-center" ><Loader2 className="animate-spin text-[#e42b52]" aria-label="Loading" /></Container></Section>;
  if (state === 'error' || !view) {
    return (
      <Section className="py-20"><Container className="max-w-xl text-center" >
        <div data-testid="pay-error"><h1 className="font-display text-3xl font-semibold">We could not open this page.</h1><p className="mt-4 text-sm text-[#686a70]">{message}</p>
        <div className="mt-6"><LinkButton variant="whatsapp" href={whatsappLink(database.settings, `Hello ${database.settings.studioName}, my payment link is not working.`)} external><MessageCircle size={16} /> Message the studio</LinkButton></div></div>
      </Container></Section>
    );
  }
  const q = view.quote;
  const paid = view.payment?.status === 'paid';
  const payable = !paid && (q.status === 'sent' || q.status === 'approved') && !(q.valid_until && q.valid_until < new Date().toISOString().slice(0, 10));
  return (
    <Section className="pb-20 pt-12 sm:pt-16"><Container className="max-w-2xl" >
      <div data-testid="pay-page">
        <Eyebrow>Your quotation</Eyebrow>
        <h1 className="font-display text-3xl font-semibold leading-tight sm:text-4xl">{q.service_title || 'Design order'}</h1>
        {view.orderStatus ? <p className="mt-3 text-sm text-[#686a70]" data-testid="order-status">Order status: <strong>{ORDER_LABEL[view.orderStatus] ?? view.orderStatus}</strong></p> : null}
        <div className="mt-8 rounded-2xl border border-[#eadfd3] bg-white p-6">
          <dl className="space-y-2 text-sm">
            <div className="flex justify-between"><dt>Base amount</dt><dd>{rupees(q.base_amount)}</dd></div>
            {q.rush_charge > 0 ? <div className="flex justify-between"><dt>Rush charge</dt><dd>{rupees(q.rush_charge)}</dd></div> : null}
            {q.extra_design_charge > 0 ? <div className="flex justify-between"><dt>Extra design</dt><dd>{rupees(q.extra_design_charge)}</dd></div> : null}
            <div className="flex justify-between border-t border-[#f0ece6] pt-3 text-base font-bold"><dt>Total</dt><dd data-testid="pay-total">{rupees(q.total_amount)}</dd></div>
          </dl>
          {q.quantity_note ? <p className="mt-4 text-xs text-[#686a70]">Quantity: {q.quantity_note}</p> : null}
          {q.notes ? <p className="mt-2 text-xs text-[#686a70]">{q.notes}</p> : null}
          {q.valid_until ? <p className="mt-2 text-xs text-[#99999e]">Valid until {q.valid_until}</p> : null}
        </div>
        {notice ? <div className="mt-5" data-testid="pay-notice"><StateMessage tone={notice.tone}>{notice.text}</StateMessage></div> : null}
        {paid ? (
          <div className="mt-6 flex items-center gap-3 rounded-2xl bg-[#e8f7ee] p-5 text-sm text-[#1c8a4a]" data-testid="pay-paid"><Check size={20} /> Paid. Payment reference: {view.payment?.reference || 'being confirmed'}.</div>
        ) : payable ? (
          <button type="button" onClick={() => void onPay()} disabled={busy} data-testid="pay-button" className="button-coral mt-6 w-full rounded-full px-6 py-4 text-sm font-bold text-white disabled:opacity-60">{busy ? 'Opening payment…' : view.payment?.status === 'failed' ? `Try again: pay ${rupees(q.total_amount)}` : `Pay ${rupees(q.total_amount)}`}</button>
        ) : (
          <div className="mt-6"><StateMessage tone="info">This quotation cannot be paid right now ({q.status === 'expired' || (q.valid_until && q.valid_until < new Date().toISOString().slice(0, 10)) ? 'it has expired' : 'the studio has not approved it for payment'}). Please message the studio.</StateMessage></div>
        )}
        <p className="mt-4 text-[11px] leading-5 text-[#99999e]">Payments are handled by Razorpay. We never see your card details. Refunds, cancellations and delivery are explained in our <a className="underline" href="/refund-policy">refund policy</a> and <a className="underline" href="/delivery-policy">delivery policy</a>.</p>
        <div className="mt-6"><LinkButton variant="outline" href={whatsappLink(database.settings, `Hello ${database.settings.studioName}, I have a question about my quotation for ${q.service_title}.`)} external><MessageCircle size={16} /> Ask the studio</LinkButton></div>
      </div>
    </Container></Section>
  );
}
