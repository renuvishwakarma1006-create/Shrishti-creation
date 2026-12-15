-- Rollback for migration 008. Removes only what 008 added; quotations, orders and payments are untouched.
drop function if exists public.issue_quote_link(uuid);
drop index if exists public.quotations_access_token_idx;
alter table public.quotations drop column if exists accepted_at;
alter table public.quotations drop column if exists access_token_hash;
