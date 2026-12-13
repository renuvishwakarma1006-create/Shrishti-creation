import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { SERVICES, SERVICE_CATEGORIES, type CanvaDesignSpec, type Service, type ServiceCategory } from '@/data/services';

/**
 * Services come from Supabase (`service_categories`, `services`) when those tables exist and hold rows,
 * otherwise from the built-in list. The `source` is exposed so the UI can say which one is showing.
 */
export type ServicesState = { categories: ServiceCategory[]; services: Service[]; source: 'database' | 'builtin'; loading: boolean };

type CatRow = { id: string; name: string; description: string; accent: string; sort_order: number; status: string };
type SvcRow = { id: string; category_id: string; title: string; description: string; image: string; price_from: number | null; price_note: string; canva_spec: CanvaDesignSpec | null; delivery_note?: string | null; status: string; sort_order: number };

export function mapCategory(row: CatRow): ServiceCategory {
  return { id: row.id, name: row.name, description: row.description, accent: row.accent || '#1e2024', sortOrder: row.sort_order, status: row.status === 'inactive' ? 'inactive' : 'active' };
}
export function mapService(row: SvcRow): Service {
  return { id: row.id, categoryId: row.category_id, title: row.title, description: row.description, image: row.image ?? '', priceFrom: row.price_from, priceNote: row.price_note ?? '', canva: row.canva_spec ?? null, deliveryNote: row.delivery_note ?? '', status: row.status === 'inactive' ? 'inactive' : 'active', sortOrder: row.sort_order };
}

let cache: ServicesState | null = null;

export async function loadServices(): Promise<ServicesState> {
  if (!supabase) return { categories: SERVICE_CATEGORIES, services: SERVICES, source: 'builtin', loading: false };
  try {
    const [c, s] = await Promise.all([
      supabase.from('service_categories').select('*').eq('status', 'active').order('sort_order'),
      supabase.from('services').select('*').eq('status', 'active').order('sort_order'),
    ]);
    if (c.error || s.error || !c.data?.length || !s.data?.length) throw new Error('no service tables');
    return { categories: (c.data as CatRow[]).map(mapCategory), services: (s.data as SvcRow[]).map(mapService), source: 'database', loading: false };
  } catch {
    return { categories: SERVICE_CATEGORIES, services: SERVICES, source: 'builtin', loading: false };
  }
}

export function useServices(): ServicesState {
  const [state, setState] = useState<ServicesState>(cache ?? { categories: SERVICE_CATEGORIES, services: SERVICES, source: 'builtin', loading: true });
  useEffect(() => {
    let live = true;
    void loadServices().then((next) => { cache = next; if (live) setState(next); });
    return () => { live = false; };
  }, []);
  return state;
}

export const formatPrice = (service: Service): string => (service.priceFrom ? `From ₹${service.priceFrom.toLocaleString('en-IN')}${service.priceNote ? ` · ${service.priceNote}` : ''}` : 'Request a quote');
