-- Migration 011 (PREPARED, NOT APPLIED): Game Zone leaderboard.
-- Additive only. Rollback: 20261219_011_game_scores_rollback.sql
-- Anyone (no login) may add a score and read the board; nobody but the studio may change or delete rows.
-- Scores are sent by the browser, so they can be faked by a determined visitor: the checks below only
-- cap obvious nonsense. The studio can hide a bad row by deleting it from the dashboard.
begin;

create table if not exists public.game_scores (
  id          uuid primary key default gen_random_uuid(),
  game        text not null check (game in ('car-racing', 'tractor', 'jcb', 'bike-racing')),
  player_name text not null check (char_length(player_name) between 1 and 24),
  score       integer not null check (score between 1 and 1000000),
  created_at  timestamptz not null default now()
);
create index if not exists game_scores_board_idx on public.game_scores (game, score desc);

alter table public.game_scores enable row level security;

drop policy if exists game_scores_read on public.game_scores;
create policy game_scores_read on public.game_scores for select to anon, authenticated using (true);

drop policy if exists game_scores_insert on public.game_scores;
create policy game_scores_insert on public.game_scores for insert to anon, authenticated
  with check (created_at > now() - interval '1 minute' and created_at < now() + interval '1 minute');

drop policy if exists game_scores_studio_delete on public.game_scores;
create policy game_scores_studio_delete on public.game_scores for delete to authenticated using (public.is_studio_user());

grant select, insert on public.game_scores to anon, authenticated;
grant delete on public.game_scores to authenticated;

commit;
