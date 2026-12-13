// Supabase Edge Function: canva
//
// Server side of the Canva Connect integration (OAuth with PKCE, token storage, design API calls).
// Secrets (set in the Supabase dashboard, never in git or chat): CANVA_CLIENT_ID, CANVA_CLIENT_SECRET,
// CANVA_REDIRECT_URI, CANVA_TOKEN_KEY (32 random bytes, base64). SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY are injected.
// Deploy:  supabase functions deploy canva      (verify_jwt = true: only signed-in users can call it)
import { createClient } from 'npm:@supabase/supabase-js@2';
import { configFromEnv, createHandler, parseAllowedOrigins, type Store } from './core.ts';

const url = Deno.env.get('SUPABASE_URL');
const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
if (!url || !serviceKey) throw new Error('canva: SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY are not set');
const db = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });

const fail = (what: string, error: { message: string } | null) => { if (error) throw new Error(`${what} failed: ${error.message}`); };

const store: Store = {
  async saveState(row) {
    // Housekeeping: expired, never-used sign-in states are removed so the table cannot grow without bound.
    await db.from('canva_oauth_states').delete().lt('expires_at', new Date().toISOString());
    fail('saveState', (await db.from('canva_oauth_states').insert(row)).error);
  },
  async takeState(hash) {
    const { data, error } = await db.from('canva_oauth_states').delete().eq('state_hash', hash).select('user_id, code_verifier_enc, expires_at').maybeSingle();
    fail('takeState', error);
    return data;
  },
  async getConnection(userId) {
    const { data, error } = await db.from('canva_connections').select('user_id, canva_user_id, display_name, scopes, access_token_enc, refresh_token_enc, expires_at').eq('user_id', userId).maybeSingle();
    fail('getConnection', error);
    return data;
  },
  async upsertConnection(row) { fail('upsertConnection', (await db.from('canva_connections').upsert({ ...row, updated_at: new Date().toISOString() }, { onConflict: 'user_id' })).error); },
  async deleteConnection(userId) { fail('deleteConnection', (await db.from('canva_connections').delete().eq('user_id', userId)).error); },
  async upsertDesign(row) { fail('upsertDesign', (await db.from('canva_designs').upsert({ ...row, updated_at: new Date().toISOString() }, { onConflict: 'user_id,canva_design_id' })).error); },
  async listDesigns(userId) {
    const { data, error } = await db.from('canva_designs').select('user_id, canva_design_id, title, service_id, edit_url, view_url, thumbnail_url, export_url, notes').eq('user_id', userId).order('updated_at', { ascending: false });
    fail('listDesigns', error);
    return data ?? [];
  },
  async getDesign(userId, id) {
    const { data, error } = await db.from('canva_designs').select('user_id, canva_design_id, title, service_id, edit_url, view_url, thumbnail_url, export_url, notes').eq('user_id', userId).eq('canva_design_id', id).maybeSingle();
    fail('getDesign', error);
    return data;
  },
  async isAdmin(userId) {
    const { data, error } = await db.from('admin_profiles').select('id').eq('id', userId).maybeSingle();
    fail('isAdmin', error);
    return Boolean(data);
  },
  async counts() {
    const a = await db.from('canva_connections').select('user_id', { count: 'exact', head: true });
    const b = await db.from('canva_designs').select('id', { count: 'exact', head: true });
    return { connections: a.count ?? 0, designs: b.count ?? 0 };
  },
};

Deno.serve(createHandler({
  config: configFromEnv((k) => Deno.env.get(k)),
  store,
  fetch,
  now: Date.now,
  allowedOrigins: parseAllowedOrigins(Deno.env.get('ALLOWED_ORIGINS')),
  async userId(authorization) {
    const token = authorization?.replace(/^Bearer\s+/i, '');
    if (!token) return null;
    const { data, error } = await db.auth.getUser(token);
    return error ? null : data.user?.id ?? null;
  },
}));
