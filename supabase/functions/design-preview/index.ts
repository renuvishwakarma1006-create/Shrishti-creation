// Supabase Edge Function: design-preview
//
// Stores and serves a customer's design preview image WITHOUT any public access to the
// `design-previews` Storage bucket (see supabase/task2/task2b_lockdown.sql). It runs with the
// project's service-role key, which Supabase injects into the function's environment
// (SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY). That key never reaches the browser.
//
// Every call must carry the design's share token; see handler.ts for the full rules.
//
// Deploy (only after the 2A SQL is applied):  supabase functions deploy design-preview
// JWT verification is set per supabase/config.toml (see the note there): the function does its own
// share-token + project-id authorisation either way.

import { createClient } from 'npm:@supabase/supabase-js@2';
import { createHandler, parseAllowedOrigins, type Backend } from './handler.ts';

const BUCKET = 'design-previews';

const url = Deno.env.get('SUPABASE_URL');
const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
if (!url || !serviceKey) throw new Error('design-preview: SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY are not set');

const db = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });

const backend: Backend = {
  async findProject(id, token) {
    const { data, error } = await db.from('design_projects').select('id').eq('id', id).eq('share_token', token).maybeSingle();
    if (error) throw new Error(`lookup failed: ${error.message}`);
    return data ? { id: String(data.id) } : null;
  },
  async findProjectByToken(token) {
    const { data, error } = await db.from('design_projects').select('id').eq('share_token', token).maybeSingle();
    if (error) throw new Error(`lookup failed: ${error.message}`);
    return data ? { id: String(data.id) } : null;
  },
  async upload(path, bytes, contentType) {
    const { error } = await db.storage.from(BUCKET).upload(path, bytes, { contentType, upsert: true });
    if (error) throw new Error(`upload failed: ${error.message}`);
  },
  async setPreviewMarker(projectId, marker) {
    const { error } = await db.from('design_projects').update({ preview_data_url: marker }).eq('id', projectId);
    if (error) throw new Error(`marker update failed: ${error.message}`);
  },
  async recordAsset(projectId, path, label) {
    const { error } = await db
      .from('design_assets')
      .upsert({ id: projectId, project_id: projectId, kind: 'preview', label, storage_path: path }, { onConflict: 'id' });
    if (error) throw new Error(`asset record failed: ${error.message}`);
  },
  async sign(path, seconds) {
    // Signing a missing object would still return a URL that 404s, so confirm the file exists first.
    const slash = path.lastIndexOf('/');
    const { data: found, error: listError } = await db.storage
      .from(BUCKET)
      .list(path.slice(0, slash), { limit: 1, search: path.slice(slash + 1) });
    if (listError || !found?.some((entry) => entry.name === path.slice(slash + 1))) return null;
    const { data, error } = await db.storage.from(BUCKET).createSignedUrl(path, seconds);
    if (error || !data?.signedUrl) return null;
    return data.signedUrl;
  },
};

// ALLOWED_ORIGINS (optional secret): extra comma-separated origins, e.g. a custom domain.
Deno.serve(createHandler(backend, parseAllowedOrigins(Deno.env.get('ALLOWED_ORIGINS'))));
