import { createClient, type SupabaseClient } from '@supabase/supabase-js';

/**
 * Supabase client. Only the browser-safe key is read from the environment — the
 * "publishable" key (Supabase's current name for the old "anon" key) is safe to ship;
 * service-role keys must never reach the browser. When the variables are missing the app
 * runs on the clearly-labelled sample catalogue instead (see `catalogService`).
 */

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
// Supabase renamed the browser-safe key from "anon" to "publishable"; accept either name.
const supabaseKey =
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? import.meta.env.VITE_SUPABASE_ANON_KEY;

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseKey);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl as string, supabaseKey as string, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
    })
  : null;

/** Public bucket for portfolio/product artwork, private bucket for customer design files. */
export const storageBuckets = {
  publicAssets: 'public-assets',
  designPreviews: 'design-previews',
  designDocuments: 'design-documents',
} as const;
