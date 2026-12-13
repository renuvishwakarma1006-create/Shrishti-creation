// Supabase Edge Function: submit-enquiry
//
// Receives customer enquiries from the website, validates them and stores them with the service-role
// key (injected by Supabase; never sent to the browser). Once this is live, the open "anyone can insert"
// policy on public.enquiries can be removed (see supabase/migrations/20261213_002_enquiries_via_function.sql).
//
// Deploy:  supabase functions deploy submit-enquiry     (verify_jwt = false, see supabase/config.toml)
import { createClient } from 'npm:@supabase/supabase-js@2';
import { configFromEnv, sendAck } from './whatsapp.ts';
import { createHandler, parseAllowedOrigins, type Backend } from './handler.ts';

const url = Deno.env.get('SUPABASE_URL');
const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
if (!url || !serviceKey) throw new Error('submit-enquiry: SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY are not set');

const db = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });

const backend: Backend = {
  async projectMatches(id, token) {
    const { data, error } = await db.from('design_projects').select('id').eq('id', id).eq('share_token', token).maybeSingle();
    if (error) throw new Error(`lookup failed: ${error.message}`);
    return Boolean(data);
  },
  async countSince(sinceIso, phone) {
    let query = db.from('enquiries').select('id', { count: 'exact', head: true }).gte('created_at', sinceIso);
    if (phone) query = query.eq('customer_phone', phone);
    const { count, error } = await query;
    if (error) throw new Error(`count failed: ${error.message}`);
    return count ?? 0;
  },
  async insert(row) {
    const { error } = await db.from('enquiries').insert(row);
    if (error) throw new Error(`insert failed: ${error.message}`);
  },
  // Links an enquiry to the signed-in customer. Switched on ONLY after migration 003 adds enquiries.user_id
  // (set the secret LINK_ENQUIRIES_TO_USER=true then); until then it is absent and nothing changes.
  ...(Deno.env.get('LINK_ENQUIRIES_TO_USER') === 'true'
    ? {
        async userFromAuth(authorization: string | null) {
          const token = authorization?.replace(/^Bearer\s+/i, '');
          if (!token) return null;
          const { data, error } = await db.auth.getUser(token);
          return error ? null : data.user?.id ?? null;
        },
      }
    : {}),
  // Sends only when the WhatsApp secrets are set; otherwise reports 'not-configured'.
  acknowledge(row) {
    return sendAck(
      { phone: row.customer_phone, customerName: row.customer_name, productName: row.product_name, templateName: row.template_name },
      configFromEnv((key) => Deno.env.get(key)),
    );
  },
};

Deno.serve(createHandler(backend, parseAllowedOrigins(Deno.env.get('ALLOWED_ORIGINS'))));
