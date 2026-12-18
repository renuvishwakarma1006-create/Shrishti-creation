// Supabase Edge Function: upload-design  (verify_jwt = false, see supabase/config.toml)
// Stores a customer's own design picture in the private `design-uploads` bucket with the service role.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { createHandler, parseAllowedOrigins, type Backend } from './core.ts';

const url = Deno.env.get('SUPABASE_URL');
const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
if (!url || !serviceKey) throw new Error('upload-design: SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY are not set');

const db = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });

const backend: Backend = {
  async put(path, bytes, contentType) {
    const { error } = await db.storage.from('design-uploads').upload(path, bytes, { contentType, upsert: false });
    if (error) throw new Error(`upload failed: ${error.message}`);
  },
};

Deno.serve(createHandler(backend, parseAllowedOrigins(Deno.env.get('ALLOWED_ORIGINS'))));
