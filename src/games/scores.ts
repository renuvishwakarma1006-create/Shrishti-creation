import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';

/**
 * Points and leaderboards for the Game Zone.
 *
 * - Points: every finished run converts its score into points (score / 10, rounded down) that add
 *   up in this browser, with a level and badge for the total.
 * - Leaderboard: each game keeps its own top-10 in this browser. When the studio backend has the
 *   `game_scores` table (migration 011), scores are also saved there and the board shows the
 *   best players from everyone; until then the board quietly stays device-only.
 */

export type GameId = 'car-racing' | 'tractor' | 'jcb' | 'bike-racing';
export type ScoreEntry = { name: string; score: number; at: string };

const POINTS_KEY = 'scp.games.points';
const NAME_KEY = 'scp.games.name';
const BOARD_KEY = (game: GameId) => `scp.games.board.${game}`;
const MAX_SCORE = 1_000_000;

const read = <T,>(key: string, fallback: T): T => {
  try { const raw = localStorage.getItem(key); return raw ? (JSON.parse(raw) as T) : fallback; } catch { return fallback; }
};
const write = (key: string, value: unknown) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage full or private */ } };
const changed = () => window.dispatchEvent(new Event('scp-games-change'));

export const pointsForScore = (score: number) => Math.max(0, Math.floor(score / 10));

export type Wallet = { points: number; games: number; best: Partial<Record<GameId, number>> };
export const getWallet = (): Wallet => read<Wallet>(POINTS_KEY, { points: 0, games: 0, best: {} });

export const LEVELS = [
  { min: 0, name: 'Learner', hi: 'नौसिखिया' },
  { min: 200, name: 'Driver', hi: 'ड्राइवर' },
  { min: 800, name: 'Pro Driver', hi: 'प्रो ड्राइवर' },
  { min: 2000, name: 'Champion', hi: 'चैंपियन' },
  { min: 5000, name: 'Legend', hi: 'लीजेंड' },
];
export function levelFor(points: number) {
  let index = 0;
  LEVELS.forEach((l, i) => { if (points >= l.min) index = i; });
  const next = LEVELS[index + 1];
  return { ...LEVELS[index], index, next, progress: next ? (points - LEVELS[index].min) / (next.min - LEVELS[index].min) : 1 };
}

export const getPlayerName = () => read<string>(NAME_KEY, '');
export const setPlayerName = (name: string) => { write(NAME_KEY, cleanName(name)); changed(); };
export const cleanName = (name: string) => name.replace(/[^\p{L}\p{N} ._-]/gu, '').trim().slice(0, 24);

export const localBoard = (game: GameId): ScoreEntry[] => read<ScoreEntry[]>(BOARD_KEY(game), []);

/** Records a finished run: adds points, updates the personal best and both leaderboards. */
export async function recordRun(game: GameId, score: number, name: string): Promise<{ points: number; newBest: boolean; savedOnline: boolean }> {
  const safe = Math.min(MAX_SCORE, Math.max(0, Math.floor(score)));
  const wallet = getWallet();
  const earned = pointsForScore(safe);
  const newBest = safe > (wallet.best[game] ?? 0);
  write(POINTS_KEY, { points: wallet.points + earned, games: wallet.games + 1, best: { ...wallet.best, [game]: Math.max(safe, wallet.best[game] ?? 0) } });

  const player = cleanName(name) || 'Player';
  if (safe > 0) {
    const board = [...localBoard(game), { name: player, score: safe, at: new Date().toISOString() }].sort((a, b) => b.score - a.score).slice(0, 10);
    write(BOARD_KEY(game), board);
  }

  let savedOnline = false;
  if (supabase && safe > 0) {
    const { error } = await supabase.from('game_scores').insert({ game, player_name: player, score: safe });
    savedOnline = !error;
  }
  changed();
  return { points: earned, newBest, savedOnline };
}

export type BoardState = { status: 'loading' | 'online' | 'local'; entries: ScoreEntry[] };

async function loadBoard(game: GameId): Promise<BoardState> {
  const local = localBoard(game);
  if (!supabase) return { status: 'local', entries: local };
  const { data, error } = await supabase.from('game_scores').select('player_name, score, created_at').eq('game', game).order('score', { ascending: false }).limit(10);
  if (error) return { status: 'local', entries: local };
  return { status: 'online', entries: ((data ?? []) as { player_name: string; score: number; created_at: string }[]).map((r) => ({ name: r.player_name, score: r.score, at: r.created_at })) };
}

export function useLeaderboard(game: GameId) {
  const [state, setState] = useState<BoardState>({ status: 'loading', entries: [] });
  const reload = useCallback(() => { void loadBoard(game).then(setState); }, [game]);
  useEffect(() => {
    let live = true;
    const run = () => { void loadBoard(game).then((s) => { if (live) setState(s); }); };
    run();
    window.addEventListener('scp-games-change', run);
    return () => { live = false; window.removeEventListener('scp-games-change', run); };
  }, [game]);
  return { state, reload };
}

export function useWallet() {
  const [wallet, setWallet] = useState<Wallet>(() => getWallet());
  useEffect(() => {
    const sync = () => setWallet(getWallet());
    window.addEventListener('scp-games-change', sync);
    window.addEventListener('storage', sync);
    return () => { window.removeEventListener('scp-games-change', sync); window.removeEventListener('storage', sync); };
  }, []);
  return wallet;
}
