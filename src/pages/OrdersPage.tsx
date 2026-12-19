import { useState, type FormEvent } from 'react';
import { MessageCircle } from 'lucide-react';
import { useRouter } from '@/lib/router';
import { tokenFromInput } from '@/lib/payments';
import { useCatalog } from '@/lib/store';
import { useLang } from '@/lib/i18n';
import { whatsappLink } from '@/lib/whatsapp';
import { Container, Eyebrow, Field, LinkButton, Section, StateMessage, TextInput } from '@/components/ui';

/** My Orders. Order lookup by private link opens when online ordering is switched on; until then it points to WhatsApp. */
export default function OrdersPage() {
  const { tr } = useLang();
  const { database } = useCatalog();
  const { navigate } = useRouter();
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const open = (e: FormEvent) => { e.preventDefault(); const t = tokenFromInput(code); if (!t) { setError(tr('That does not look like an order link. Paste the full link the studio sent you.')); return; } setError(''); navigate(`/pay/${t}`); };
  return (
    <Section className="pb-20 pt-12 sm:pt-16"><Container className="max-w-2xl" >
      <div data-testid="orders-page">
        <Eyebrow>{tr('My orders')}</Eyebrow>
        <h1 className="font-display text-4xl font-semibold leading-[1] tracking-[-0.03em] sm:text-5xl">{tr('Track your order.')}</h1>
        <p className="mt-5 text-sm leading-7 text-[#686a70]">{tr('There is no account to create. After you send an enquiry the studio replies with a quotation and a private link for your order. Paste that link below to see your quotation, your order status and your payment. If you have lost it, message the studio and we will send it again.')}</p>
        <form onSubmit={open} noValidate className="mt-8 space-y-3" data-testid="orders-form" aria-label={tr('Open my order')}>
          <Field label={tr('Your order link')}><TextInput value={code} onChange={(e) => setCode(e.target.value)} placeholder={tr('Paste the link from WhatsApp')} /></Field>
          {error ? <StateMessage tone="error">{error}</StateMessage> : null}
          <button type="submit" className="button-coral rounded-full px-6 py-3 text-sm font-bold text-white">{tr('Open my order')}</button>
        </form>
        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <LinkButton variant="whatsapp" href={whatsappLink(database.settings, `Hello ${database.settings.studioName}, I would like an update on my order.`)} external><MessageCircle size={16} /> {tr('Ask on WhatsApp')}</LinkButton>
          <LinkButton variant="outline" href="/quote">{tr('Send a new enquiry')}</LinkButton>
        </div>
      </div>
    </Container></Section>
  );
}
