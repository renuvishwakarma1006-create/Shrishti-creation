// Supabase Edge Function: payments (Razorpay webhook receiver). PREPARED, NOT DEPLOYED.
// Secrets: RAZORPAY_WEBHOOK_SECRET (and later RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET for order creation). Set in the Supabase dashboard only.
// Deploy only after the owner activates payments:  supabase functions deploy payments --no-verify-jwt
// (Razorpay cannot send a Supabase JWT; the HMAC signature is the authentication.)
import { createClient } from 'npm:@supabase/supabase-js@2';
import { handleWebhook, type PaymentStore } from './core.ts';

const db = createClient(Deno.env.get('SUPABASE_URL') ?? '', Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '', { auth: { persistSession: false, autoRefreshToken: false } });

const store: PaymentStore = {
  async recordEvent(e) {
    const { error } = await db.from('payment_events').insert(e);
    if (!error) return 'new';
    if (error.code === '23505') return 'duplicate';
    throw new Error(error.message);
  },
  async getPayment(id) {
    const { data, error } = await db.from('payments').select('provider_order_id, amount_paise, status').eq('provider_order_id', id).maybeSingle();
    if (error) throw new Error(error.message);
    return data;
  },
  async updatePayment(id, patch) {
    const { error } = await db.from('payments').update(patch).eq('provider_order_id', id);
    if (error) throw new Error(error.message);
  },
  async log(level, message) { await db.from('integration_logs').insert({ source: 'payments', level, message }); },
};

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('method not allowed', { status: 405 });
  const rawBody = await req.text();
  const result = await handleWebhook({ rawBody, signature: req.headers.get('x-razorpay-signature'), eventId: req.headers.get('x-razorpay-event-id'), secret: Deno.env.get('RAZORPAY_WEBHOOK_SECRET') }, store);
  return new Response(JSON.stringify(result.body), { status: result.status, headers: { 'content-type': 'application/json' } });
});
