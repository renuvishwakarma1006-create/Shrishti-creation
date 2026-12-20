import { useRef, useState, type FormEvent } from 'react';
import { ShoppingCart, Trash2 } from 'lucide-react';
import { useServices } from '@/lib/services';
import { useLang } from '@/lib/i18n';
import { useRouter } from '@/lib/router';
import { checkoutCart, clearCart, removeFromCart, setQuantity, useCart, useFixedPriceIds } from '@/lib/cart';
import { Container, EmptyState, Eyebrow, Field, LinkButton, Section, StateMessage, TextInput } from '@/components/ui';

const rupees = (n: number) => `₹${Number(n).toLocaleString('en-IN')}`;

/** Cart and checkout for fixed-price items. The total shown is a preview; the server recalculates it from the studio's prices. */
export default function CartPage() {
  const { tr } = useLang();
  const { services } = useServices();
  const fixed = useFixedPriceIds();
  const lines = useCart();
  const { navigate } = useRouter();
  const [name, setName] = useState(''); const [phone, setPhone] = useState(''); const [website, setWebsite] = useState('');
  const [error, setError] = useState(''); const [busy, setBusy] = useState(false); const busyRef = useRef(false);
  const rows = lines.map((l) => ({ l, s: services.find((x) => x.id === l.serviceId) })).filter((r) => r.s && fixed.has(r.l.serviceId)) as { l: { serviceId: string; quantity: number }; s: NonNullable<ReturnType<typeof services.find>> }[];
  const total = rows.reduce((sum, r) => sum + (r.s.priceFrom ?? 0) * r.l.quantity, 0);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (busyRef.current) return; setError('');
    if (!name.trim()) return setError(tr('Please tell us your name.'));
    if (!/^[+]?[0-9 ]{10,16}$/.test(phone.trim())) return setError(tr('Please enter a phone number with 10 to 15 digits.'));
    busyRef.current = true; setBusy(true);
    try { const token = await checkoutCart({ name: name.trim(), phone: phone.trim(), website }, rows.map((r) => r.l)); clearCart(); navigate(`/pay/${token}`); }
    catch (err) { setError(err instanceof Error ? err.message : tr('We could not create your order. Please try again.')); }
    finally { busyRef.current = false; setBusy(false); }
  };

  return (
    <Section className="pb-20 pt-12 sm:pt-16"><Container className="max-w-3xl">
      <div data-testid="cart-page">
        <Eyebrow>{tr('Your cart')}</Eyebrow>
        <h1 className="font-display text-4xl font-semibold leading-[1] tracking-[-0.03em] sm:text-5xl">{tr('Review and pay.')}</h1>
        {rows.length === 0 ? (
          <div className="mt-8"><EmptyState title={tr('Your cart is empty')} text={tr('Items with a fixed price can be bought here. For anything else, send an enquiry and we will quote for it.')} action={<LinkButton variant="coral" href="/services">{tr('Browse services')}</LinkButton>} /></div>
        ) : (
          <form onSubmit={onSubmit} noValidate className="mt-8 space-y-6" aria-label={tr('Checkout')}>
            <div className="divide-y divide-[#f0ece6] rounded-2xl border border-[#eadfd3] bg-white" data-testid="cart-lines">
              {rows.map(({ l, s }) => (
                <div key={l.serviceId} className="flex flex-wrap items-center gap-4 p-4">
                  <div className="min-w-0 flex-1"><p className="text-sm font-bold">{s.title}</p><p className="text-xs text-[#686a70]">{tr('{price} each', { price: rupees(s.priceFrom ?? 0) })}</p></div>
                  <input type="number" min={1} max={1000} value={l.quantity} aria-label={tr('Quantity for {name}', { name: s.title })} onChange={(e) => setQuantity(l.serviceId, Number(e.target.value))} className="w-20 rounded-xl border border-[#e4ddd4] px-3 py-2 text-sm" />
                  <span className="w-24 text-right text-sm font-bold">{rupees((s.priceFrom ?? 0) * l.quantity)}</span>
                  <button type="button" aria-label={tr('Remove {name}', { name: s.title })} onClick={() => removeFromCart(l.serviceId)} className="text-[#99999e] hover:text-[#e42b52]"><Trash2 size={16} /></button>
                </div>
              ))}
              <div className="flex justify-between p-4 text-base font-bold"><span>{tr('Total')}</span><span data-testid="cart-total">{rupees(total)}</span></div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={tr('Your name')}><TextInput value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" /></Field>
              <Field label={tr('Phone (WhatsApp)')}><TextInput value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" autoComplete="tel" /></Field>
            </div>
            <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" value={website} onChange={(e) => setWebsite(e.target.value)} className="absolute -left-[9999px] h-0 w-0 opacity-0" />
            {error ? <StateMessage tone="error">{error}</StateMessage> : null}
            <button type="submit" disabled={busy} data-testid="checkout-button" className="button-coral inline-flex w-full items-center justify-center gap-2 rounded-full px-6 py-4 text-sm font-bold text-white disabled:opacity-60"><ShoppingCart size={16} /> {busy ? tr('Creating your order…') : tr('Continue to payment')}</button>
            <p className="text-[11px] leading-5 text-[#99999e]">{tr("You pay on the next page through Razorpay. The final amount is confirmed by our server from the studio's prices.")}</p>
          </form>
        )}
      </div>
    </Container></Section>
  );
}
