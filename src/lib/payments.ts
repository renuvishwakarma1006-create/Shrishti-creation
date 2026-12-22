import { supabase } from '@/lib/supabase';

/**
 * Browser side of online payment (Razorpay Standard Checkout). No account: the customer opens a private link the studio
 * created. The amount is decided on the server from the studio's quotation; the browser only asks to pay and opens
 * Razorpay's own checkout. A payment counts as paid only after the server marked it paid: on the customer's return the server
 * checks the signature and asks Razorpay itself (verify-payment); the signed webhook is the second, independent way. This file
 * waits for one of them. No keys live here (the public key id comes from the server).
 */
export class PayError extends Error { code: string; constructor(message: string, code: string) { super(message); this.code = code; } }

export type QuoteView = {
  quote: { service_title: string; customer_name: string; base_amount: number; rush_charge: number; extra_design_charge: number; total_amount: number; quantity_note: string; notes: string; status: string; valid_until: string | null };
  orderStatus: string | null;
  orderRef?: string | null;
  payment: { status: string; reference: string | null; refundStatus: string; paidAt?: string | null } | null;
};

async function call<T>(body: Record<string, unknown>): Promise<T> {
  if (!supabase) throw new PayError('Online payment needs the live studio backend.', 'no-backend');
  const { data, error } = await supabase.functions.invoke('payments', { body });
  if (!error) return data as T;
  const res = (error as { context?: unknown }).context;
  if (res instanceof Response) {
    try { const d = (await res.json()) as { error?: string; code?: string }; throw new PayError(d.error ?? 'Something went wrong.', d.code ?? 'error'); } catch (e) { if (e instanceof PayError) throw e; }
  }
  throw new PayError('We could not reach the payment service. Please try again.', 'unreachable');
}

export const getQuote = (token: string) => call<QuoteView>({ action: 'get-quote', token });
const createOrder = (token: string) => call<{ keyId: string; orderId: string; amountPaise: number }>({ action: 'create-order', token });
const paymentStatus = (token: string) => call<{ status: string }>({ action: 'payment-status', token });
const verifyPayment = (token: string, r: RazorpayResponse) => call<{ verified: boolean }>({ action: 'verify-payment', token, orderId: r.razorpay_order_id, paymentId: r.razorpay_payment_id, signature: r.razorpay_signature });

/** Pulls the secret out of a pasted link or code. */
export const tokenFromInput = (value: string): string | null => {
  const m = value.trim().match(/[a-f0-9]{64}/i);
  return m ? m[0].toLowerCase() : null;
};

type RazorpayResponse = { razorpay_payment_id: string; razorpay_order_id: string; razorpay_signature: string };
type RazorpayCtor = new (o: Record<string, unknown>) => { open(): void; on(ev: string, cb: () => void): void };
function loadCheckout(): Promise<RazorpayCtor> {
  const w = window as unknown as { Razorpay?: RazorpayCtor };
  if (w.Razorpay) return Promise.resolve(w.Razorpay);
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'https://checkout.razorpay.com/v1/checkout.js';
    s.onload = () => (w.Razorpay ? resolve(w.Razorpay) : reject(new PayError('The payment window could not load.', 'script')));
    s.onerror = () => reject(new PayError('The payment window could not load. Check your connection and try again.', 'script'));
    document.head.appendChild(s);
  });
}

/** Waits (up to about 30 s) for the signed webhook to mark the payment paid. */
export async function waitForPaid(token: string): Promise<boolean> {
  for (let i = 0; i < 15; i += 1) {
    try { if ((await paymentStatus(token)).status === 'paid') return true; } catch { /* keep waiting */ }
    await new Promise((res) => setTimeout(res, 2000));
  }
  return false;
}

/** Opens Razorpay checkout. 'paid' once the server confirmed it, 'pending' if confirmation is slow, 'dismissed' if the customer closed it; failures throw PayError. */
export async function pay(token: string, prefill: { name?: string }): Promise<'paid' | 'pending' | 'dismissed'> {
  const order = await createOrder(token);
  const Razorpay = await loadCheckout();
  return new Promise((resolve, reject) => {
    const rz = new Razorpay({
      key: order.keyId, order_id: order.orderId, amount: order.amountPaise, currency: 'INR', name: 'Shrishti Creation Point',
      prefill: { name: prefill.name ?? '' },
      // UPI first: on a phone Razorpay opens the customer's UPI app with the amount filled in, and they only enter their PIN.
      config: { display: { blocks: { upi: { name: 'Pay with UPI', instruments: [{ method: 'upi' }] } }, sequence: ['block.upi'], preferences: { show_default_blocks: true } } },
      // The browser's word is never enough: the server re-checks with Razorpay, and otherwise we wait for the signed webhook.
      handler: (r: RazorpayResponse) => {
        void verifyPayment(token, r).then((v) => (v.verified ? true : waitForPaid(token)), () => waitForPaid(token)).then((ok) => resolve(ok ? 'paid' : 'pending')).catch(reject);
      },
      modal: { ondismiss: () => resolve('dismissed') },
    });
    rz.on('payment.failed', () => reject(new PayError('The payment did not go through. You were not charged; please try again.', 'failed')));
    rz.open();
  });
}
export type { RazorpayResponse };
