-- Rollback for migration 009. Only removes the flag; services and prices are untouched.
alter table public.services drop column if exists price_is_fixed;
