import { useEffect, useRef, useState } from 'react';
import { Check, Loader2, MessageCircle, Printer } from 'lucide-react';
import { useCatalog } from '@/lib/store';
import { useLang } from '@/lib/i18n';
import { getQuote, pay, PayError, type QuoteView } from '@/lib/payments';
import { whatsappLink } from '@/lib/whatsapp';
import { Container, Eyebrow, LinkButton, Section, StateMessage } from '@/components/ui';

const rupees = (n: number) => `₹${Number(n).toLocaleString('en-IN')}`;
const ORDER_LABEL: Record<string, string> = { enquiry_received: 'Enquiry received', awaiting_quotation: 'Awaiting quotation', awaiting_confirmation: 'Awaiting your confirmation', confirmed: 'Confirmed', design_in_progress: 'Design in progress', awaiting_customer_approval: 'Waiting for your approval', ready_for_printing: 'Ready for printing', completed: 'Completed', cancelled: 'Cancelled' };

/** Private quotation and payment page, reached from the link the studio sends. No account, no login. */
export default function PayPage({ token }: { token: string }) {
  const { tr } = useLang();
  const { database } = useCatalog();
  const [view, setView] = useState<QuoteView | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ tone: 'info' | 'error' | 'success'; text: string } | null>(null);
  const busyRef = useRef(false);

  const load = async () => {
    try { setView(await getQuote(token)); setState('ready'); }
    catch (e) { setMessage(e instanceof PayError ? e.message : tr('We could not load this page.')); setState('error'); }
  };
  useEffect(() => { void load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [token]);

  const onPay = async () => {
    if (busyRef.current || !view) return;
    busyRef.current = true; setBusy(true); setNotice(null);
    try {
      const result = await pay(token, { name: view.quote.customer_name });
      if (result === 'paid') setNotice({ tone: 'success', text: tr('Payment received. Thank you!') });
      else if (result === 'pending') setNotice({ tone: 'info', text: tr('Your payment is being confirmed. This page updates when the bank confirms it; you do not need to pay again.') });
      else setNotice({ tone: 'info', text: tr('Payment was cancelled. You were not charged. You can try again whenever you are ready.') });
      await load();
    } catch (e) { setNotice({ tone: 'error', text: e instanceof PayError ? e.message : tr('The payment could not be completed. Please try again.') }); }
    finally { busyRef.current = false; setBusy(false); }
  };

  if (state === 'loading') return <Section className="py-24"><Container className="flex justify-center" ><Loader2 className="animate-spin text-[#e42b52]" aria-label={tr('Loading')} /></Container></Section>;
  if (state === 'error' || !view) {
    return (
      <Section className="py-20"><Container className="max-w-xl text-center" >
        <div data-testid="pay-error"><h1 className="font-display text-3xl font-semibold">{tr('We could not open this page.')}</h1><p className="mt-4 text-sm text-[#686a70]">{message}</p>
        <div className="mt-6"><LinkButton variant="whatsapp" href={whatsappLink(database.settings, `Hello ${database.settings.studioName}, my payment link is not working.`)} external><MessageCircle size={16} /> {tr('Message the studio')}</LinkButton></div></div>
      </Container></Section>
    );
  }
  const q = view.quote;
  const paid = view.payment?.status === 'paid';
  const payable = !paid && (q.status === 'sent' || q.status === 'approved') && !(q.valid_until && q.valid_until < new Date().toISOString().slice(0, 10));
  return (
    <Section className="pb-20 pt-12 sm:pt-16"><Container className="max-w-2xl" >
      <div data-testid="pay-page">
        <Eyebrow>{tr('Your quotation')}</Eyebrow>
        <h1 className="font-display text-3xl font-semibold leading-tight sm:text-4xl">{q.service_title || tr('Design order')}</h1>
        {view.orderStatus ? <p className="mt-3 text-sm text-[#686a70]" data-testid="order-status">{tr('Order status:')} <strong>{tr(ORDER_LABEL[view.orderStatus] ?? view.orderStatus)}</strong></p> : null}
        <div className="mt-8 rounded-2xl border border-[#eadfd3] bg-white p-6">
          <dl className="space-y-2 text-sm">
            <div className="flex justify-between"><dt>{tr('Base amount')}</dt><dd>{rupees(q.base_amount)}</dd></div>
            {q.rush_charge > 0 ? <div className="flex justify-between"><dt>{tr('Rush charge')}</dt><dd>{rupees(q.rush_charge)}</dd></div> : null}
            {q.extra_design_charge > 0 ? <div className="flex justify-between"><dt>{tr('Extra design')}</dt><dd>{rupees(q.extra_design_charge)}</dd></div> : null}
            <div className="flex justify-between border-t border-[#f0ece6] pt-3 text-base font-bold"><dt>{tr('Total')}</dt><dd data-testid="pay-total">{rupees(q.total_amount)}</dd></div>
          </dl>
          {q.quantity_note ? <p className="mt-4 text-xs text-[#686a70]">{tr('Quantity: {value}', { value: q.quantity_note })}</p> : null}
          {q.notes ? <p className="mt-2 text-xs text-[#686a70]">{q.notes}</p> : null}
          {q.valid_until ? <p className="mt-2 text-xs text-[#99999e]">{tr('Valid until {date}', { date: q.valid_until })}</p> : null}
        </div>
        {notice ? <div className="mt-5" data-testid="pay-notice"><StateMessage tone={notice.tone}>{notice.text}</StateMessage></div> : null}
        {paid ? (
          <>
          <div className="mt-6 flex items-center gap-3 rounded-2xl bg-[#e8f7ee] p-5 text-sm text-[#1c8a4a]" data-testid="pay-paid"><Check size={20} /> {tr('Paid. Payment reference: {ref}.', { ref: view.payment?.reference || tr('being confirmed') })}</div>
          <section id="receipt" data-testid="receipt" className="mt-6 rounded-2xl border border-[#eadfd3] bg-white p-6 text-sm">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div><p className="font-display text-xl font-semibold">{database.settings.studioName}</p><p className="mt-1 text-xs text-[#686a70]">{[database.settings.addressLine1, database.settings.addressLine2].filter(Boolean).join(', ')}</p><p className="text-xs text-[#686a70]">{[database.settings.phone, database.settings.email].filter(Boolean).join(' · ')}</p></div>
              <p className="rounded-full bg-[#e8f7ee] px-3 py-1 text-xs font-bold text-[#1c8a4a]">{tr('Payment successful')}</p>
            </div>
            <h2 className="mt-5 text-xs font-bold uppercase tracking-[0.16em] text-[#8a8b90]">{tr('Payment receipt')}</h2>
            <dl className="mt-3 space-y-2">
              {view.orderRef ? <div className="flex justify-between gap-4"><dt>{tr('Order reference')}</dt><dd className="font-bold" data-testid="receipt-ref">{view.orderRef}</dd></div> : null}
              {view.payment?.reference ? <div className="flex justify-between gap-4"><dt>{tr('Razorpay payment ID')}</dt><dd className="break-all text-right">{view.payment.reference}</dd></div> : null}
              {view.payment?.paidAt ? <div className="flex justify-between gap-4"><dt>{tr('Paid on')}</dt><dd>{new Date(view.payment.paidAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}</dd></div> : null}
              <div className="flex justify-between gap-4"><dt>{tr('Customer')}</dt><dd>{q.customer_name}</dd></div>
              <div className="flex justify-between gap-4"><dt>{tr('Items')}</dt><dd className="text-right">{q.service_title}</dd></div>
              <div className="flex justify-between gap-4 border-t border-[#f0ece6] pt-3 text-base font-bold"><dt>{tr('Amount paid')}</dt><dd>{rupees(q.total_amount)}</dd></div>
            </dl>
            <p className="mt-4 text-[11px] text-[#99999e]">{tr('Paid online through Razorpay. Keep this receipt for your records.')}</p>
          </section>
          <button type="button" onClick={() => window.print()} className="button-outline mt-4 print:hidden" data-testid="print-receipt"><Printer size={15} /> {tr('View / print receipt')}</button>
          </>
        ) : payable ? (
          <button type="button" onClick={() => void onPay()} disabled={busy} data-testid="pay-button" className="button-coral mt-6 w-full justify-center rounded-full px-6 py-4 text-sm font-bold text-white disabled:opacity-60">{busy ? tr('Opening payment…') : view.payment?.status === 'failed' ? tr('Try again: pay {amount}', { amount: rupees(q.total_amount) }) : tr('Pay {amount}', { amount: rupees(q.total_amount) })}</button>
        ) : (
          <div className="mt-6"><StateMessage tone="info">{tr('This quotation cannot be paid right now ({why}). Please message the studio.', { why: tr(q.status === 'expired' || (q.valid_until && q.valid_until < new Date().toISOString().slice(0, 10)) ? 'it has expired' : 'the studio has not approved it for payment') })}</StateMessage></div>
        )}
        <p className="mt-4 text-[11px] leading-5 text-[#99999e]">{tr('Payments are handled by Razorpay. We never see your card details. Refunds, cancellations and delivery are explained in our')} <a className="underline" href="/refund-policy">{tr('refund policy')}</a> {tr('and')} <a className="underline" href="/delivery-policy">{tr('delivery policy')}</a>.</p>
        <div className="mt-6"><LinkButton variant="outline" href={whatsappLink(database.settings, `Hello ${database.settings.studioName}, I have a question about my quotation for ${q.service_title}.`)} external><MessageCircle size={16} /> {tr('Ask the studio')}</LinkButton></div>
      </div>
    </Container></Section>
  );
}
