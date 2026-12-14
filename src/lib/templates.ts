import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';

export type DesignTemplateRow = { id: string; title: string; categoryId: string; businessId: string; description: string; image: string; canvaUrl: string; status: string; sortOrder: number };
type Row = { id: string; title: string; category_id: string; business_id: string; description: string; image: string; canva_url: string; status: string; sort_order: number };
export const mapTemplate = (r: Row): DesignTemplateRow => ({ id: r.id, title: r.title, categoryId: r.category_id, businessId: r.business_id, description: r.description, image: r.image, canvaUrl: r.canva_url, status: r.status, sortOrder: r.sort_order });

/** Active ready-made templates the studio has published (empty until migration 005 is applied and templates are added). */
export function useTemplates(filter: { businessId?: string; categoryId?: string } = {}): DesignTemplateRow[] {
  const [rows, setRows] = useState<DesignTemplateRow[]>([]);
  const { businessId, categoryId } = filter;
  useEffect(() => {
    if (!supabase) return undefined;
    let live = true;
    let query = supabase.from('design_templates').select('id, title, category_id, business_id, description, image, canva_url, status, sort_order').eq('status', 'active').order('sort_order');
    if (businessId) query = query.eq('business_id', businessId);
    if (categoryId) query = query.eq('category_id', categoryId);
    void query.then(({ data, error }) => { if (live && !error) setRows(((data ?? []) as Row[]).map(mapTemplate)); });
    return () => { live = false; };
  }, [businessId, categoryId]);
  return rows;
}
