import { supabase } from '@/lib/supabase';

/**
 * Browser side of online payment (Razorpay). The amount is decided on the server from the studio's approved
 * quotation; the browser only asks to pay and opens Razorpay's own checkout. A payment counts as paid only after
 * the signed webhook has updated the database, which this file waits for. No keys live here.
 */
export type Payable = { quotationId: string; title: string; totalRupees: number };
export class PayError extends Error { code: string; constructor(message: string, code: string) { super(message); this.code = code; } }

/** The customer's newest approved quotation that has an order and no paid payment yet (null when there is none). */
export async function findPayable(): Promise<Payable | null> {
  if (!supabase) return null;
  const q = await supabase.from('quotations').select('id, service_title, total_amount, order_id').eq('status', 'approved').not('order_id', 'is', null).order('created_at', { ascending: false }).limit(1);
  const row = q.data?.[0] as { id: string; service_title: string; total_amount: number | string } | undefined;
  if (q.error || !row) return null;
  const paid = await supabase.from('payments').select('id').eq('quotation_id', row.id).eq('status', 'paid').limit(1);
  if (paid.data && paid.data.length) return null;
  return { quotationId: row.id, title: row.service_title, totalRupees: Number(row.total_amount) };
}

type Order = { keyId: string; orderId: string; amountPaise: number };
async function createOrder(quotationId: string): Promise<Order> {
  if (!supabase) throw new PayError('Payment needs the live studio backend.', 'no-backend');
  const { data, error } = await supabase.functions.invoke('payments', { body: { action: 'create-order', quotationId } });
  if (!error) return data as Order;
  const res = (error as { context?: unknown }).context;
  if (res instanceof Response) {
    try { const d = (await res.json()) as { error?: string; code?: string }; throw new PayError(d.error ?? 'Payment could not start.', d.code ?? 'error'); } catch (e) { if (e instanceof PayError) throw e; }
  }
  throw new PayError('We could not reach the payment service. Please try again.', 'unreachable');
}

type RazorpayResponse = { razorpay_payment_id: string; razorpay_order_id: string; razorpay_signature: string };
type RazorpayCtor = new (o: Record<string, unknown>) => { open(): void; on(ev: string, cb: () => void): void };
function loadCheckout(): Promise<RazorpayCtor> {
  const w = window as unknown as { Razorpay?: RazorpayCtor };
  if (w.Razorpay) return Promise.resolve(w.Razorpay);
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'https://checkout.razorpay.com/v1/checkout.js';
    s.onload = () => (w.Razorpay ? resolve(w.Razorpay) : reject(new PayError('Payment window could not load.', 'script')));
    s.onerror = () => reject(new PayError('Payment window could not load. Check your connection.', 'script'));
    document.head.appendChild(s);
  });
}

/** Waits (up to about 30 s) for the webhook to mark the payment paid. */
async function waitForPaid(orderId: string): Promise<boolean> {
  for (let i = 0; i < 15; i++) {
    const r = await supabase?.from('payments').select('status').eq('provider_order_id', orderId).maybeSingle();
    if ((r?.data as { status?: string } | null)?.status === 'paid') return true;
    await new Promise((res) => setTimeout(res, 2000));
  }
  return false;
}

/** Opens Razorpay checkout. Resolves 'paid' once confirmed by the server, 'pending' if confirmation is slow, 'dismissed' if the customer closed it. */
export async function payForQuotation(quotationId: string, prefill: { name?: string; email?: string }): Promise<'paid' | 'pending' | 'dismissed'> {
  const order = await createOrder(quotationId);
  const Razorpay = await loadCheckout();
  return new Promise((resolve, reject) => {
    const rz = new Razorpay({
      key: order.keyId, order_id: order.orderId, amount: order.amountPaise, currency: 'INR', name: 'Shrishti Creation Point',
      prefill: { name: prefill.name ?? '', email: prefill.email ?? '' },
      handler: (r: RazorpayResponse) => { void waitForPaid(r.razorpay_order_id).then((ok) => resolve(ok ? 'paid' : 'pending')).catch(reject); },
      modal: { ondismiss: () => resolve('dismissed') },
    });
    rz.on('payment.failed', () => reject(new PayError('The payment did not go through. You were not charged; please try again.', 'failed')));
    rz.open();
  });
}
