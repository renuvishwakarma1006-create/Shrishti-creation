-- Rollback for Task 2A: drop the functions (nothing else was changed).
drop function if exists public.get_design_project_by_token(text);
drop function if exists public.get_design_preview_by_token(text);
drop function if exists public.save_design_project(uuid, text, text, text, text, jsonb, jsonb, text, text);
