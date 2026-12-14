-- Rollback for migration 005. Export public.reviews and public.design_templates first if they hold rows you want to keep.
begin;
drop view if exists public.review_summary;
drop table if exists public.design_templates;
drop table if exists public.reviews;
drop function if exists public.reviews_guard();
commit;
