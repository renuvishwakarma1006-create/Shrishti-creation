-- Rollback for migration 003. Drops ONLY objects that migration 003 created.
-- WARNING: this deletes any rows in services, orders and the Canva tables created after 003 was applied. Export first.
begin;
drop trigger if exists enquiries_guard_user_id on public.enquiries;
drop function if exists public.enquiries_guard_user_id();
drop policy if exists enquiries_read_own on public.enquiries;
drop table if exists public.canva_designs;
drop table if exists public.canva_connections;
drop table if exists public.canva_oauth_states;
drop table if exists public.orders;
drop table if exists public.services;
drop table if exists public.service_categories;
drop index if exists public.enquiries_user_idx;
alter table public.enquiries drop column if exists user_id;
alter table public.portfolio_items drop column if exists description;
commit;
