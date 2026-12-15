-- Rollback for migration 011: removes the Game Zone leaderboard table (and every saved score).
begin;
drop table if exists public.game_scores;
commit;
