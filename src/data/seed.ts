import { categories, products } from '@/data/catalog';
import { portfolioItems, defaultSettings, testimonials } from '@/data/site';
import { templates } from '@/data/templates';
import type { Database } from '@/lib/types';

/** Snapshot of the clearly-labelled sample catalogue used until Supabase is connected. */
export function createSeedDatabase(): Database {
  return {
    categories: categories.map((category) => ({ ...category })),
    products: products.map((product) => ({ ...product })),
    templates: templates.map((template) => ({ ...template })),
    projects: [],
    enquiries: [],
    portfolio: portfolioItems.map((item) => ({ ...item })),
    testimonials: testimonials.map((item) => ({ ...item })),
    settings: { ...defaultSettings },
  };
}

export const SAMPLE_DATA_NOTICE =
  'Sample catalogue data is in use. Connect Supabase (VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY) to load the live catalogue.';
