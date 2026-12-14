import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';

export type ReviewTarget = 'studio' | 'service' | 'portfolio' | 'business';
export type Review = { id: string; rating: number; title: string; body: string; displayName: string; createdAt: string };
export type ReviewSummary = { count: number; average: number };
export type ReviewsState = { status: 'loading' | 'ready' | 'unavailable' | 'sample'; items: Review[]; summary: ReviewSummary; mine: { rating: number; title: string; body: string; status: string } | null };

const EMPTY: ReviewSummary = { count: 0, average: 0 };
const missingTable = (message: string) => /relation|does not exist|schema cache|Could not find the table/i.test(message);

type Row = { id: string; rating: number; title: string; body: string; display_name: string; created_at: string; status?: string; user_id?: string };
const toReview = (r: Row): Review => ({ id: r.id, rating: r.rating, title: r.title, body: r.body, displayName: r.display_name, createdAt: r.created_at });

export async function loadReviews(target: ReviewTarget, targetId: string, userId?: string | null): Promise<ReviewsState> {
  if (!supabase) return { status: 'sample', items: [], summary: EMPTY, mine: null };
  const list = await supabase.from('reviews').select('id, rating, title, body, display_name, created_at, status, user_id').eq('target_type', target).eq('target_id', targetId).order('created_at', { ascending: false }).limit(60);
  if (list.error) return { status: missingTable(list.error.message) ? 'unavailable' : 'ready', items: [], summary: EMPTY, mine: null };
  const rows = (list.data ?? []) as Row[];
  const approved = rows.filter((r) => r.status === 'approved');
  const mineRow = userId ? rows.find((r) => r.user_id === userId) : undefined;
  const average = approved.length ? Math.round((approved.reduce((sum, r) => sum + r.rating, 0) / approved.length) * 10) / 10 : 0;
  return { status: 'ready', items: approved.map(toReview), summary: { count: approved.length, average }, mine: mineRow ? { rating: mineRow.rating, title: mineRow.title, body: mineRow.body, status: mineRow.status ?? 'pending' } : null };
}

export async function submitReview(input: { userId: string; displayName: string; target: ReviewTarget; targetId: string; rating: number; title: string; body: string }): Promise<{ ok: boolean; error?: string }> {
  if (!supabase) return { ok: false, error: 'Reviews need the live site.' };
  if (!(input.rating >= 1 && input.rating <= 5)) return { ok: false, error: 'Please choose a star rating.' };
  const { error } = await supabase.from('reviews').upsert({ user_id: input.userId, target_type: input.target, target_id: input.targetId, rating: input.rating, title: input.title.trim().slice(0, 120), body: input.body.trim().slice(0, 1500), display_name: (input.displayName.trim() || 'Customer').slice(0, 60), status: 'pending' }, { onConflict: 'user_id,target_type,target_id' });
  return error ? { ok: false, error: missingTable(error.message) ? 'Reviews are not open yet.' : 'We could not save your review. Please try again.' } : { ok: true };
}

export function useReviews(target: ReviewTarget, targetId: string, userId?: string | null) {
  const [state, setState] = useState<ReviewsState>({ status: 'loading', items: [], summary: EMPTY, mine: null });
  const reload = useCallback(() => { void loadReviews(target, targetId, userId).then(setState); }, [target, targetId, userId]);
  useEffect(() => { let live = true; void loadReviews(target, targetId, userId).then((next) => { if (live) setState(next); }); return () => { live = false; }; }, [target, targetId, userId]);
  return { state, reload };
}
