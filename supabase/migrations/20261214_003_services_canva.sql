-- Migration 003 (PREPARED, NOT APPLIED): services catalogue, orders, customer enquiry link, Canva connection tables.
-- Additive only: new tables and two new nullable/defaulted columns. Nothing is dropped or rewritten.
-- Requires explicit owner approval before it is applied to live. Rollback: 20261214_003_services_canva_rollback.sql
-- Apply order: 1) this migration  2) deploy function canva  3) redeploy submit-enquiry (then set LINK_ENQUIRIES_TO_USER=true).
begin;

create table if not exists public.service_categories (
  id          text primary key,
  name        text not null,
  description text not null default '',
  accent      text not null default '#1e2024',
  sort_order  integer not null default 0,
  status      text not null default 'active' check (status in ('active', 'inactive')),
  created_at  timestamptz not null default now()
);

create table if not exists public.services (
  id          text primary key,
  category_id text not null references public.service_categories (id) on delete cascade,
  title       text not null,
  description text not null default '',
  image       text not null default '',
  price_from  numeric(10,2) check (price_from is null or price_from >= 0),
  price_note  text not null default '',
  canva_spec  jsonb,
  delivery_note text not null default '',
  status      text not null default 'active' check (status in ('active', 'inactive')),
  sort_order  integer not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists services_category_idx on public.services (category_id);

create table if not exists public.orders (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid references auth.users (id) on delete set null,
  enquiry_id     uuid references public.enquiries (id) on delete set null,
  customer_name  text not null default '',
  customer_phone text not null default '',
  service_title  text not null default '',
  quantity       text not null default '',
  amount         numeric(10,2) check (amount is null or amount >= 0),
  design_url     text not null default '',
  status         text not null default 'enquiry_received' check (status in ('enquiry_received', 'awaiting_quotation', 'awaiting_confirmation', 'confirmed', 'design_in_progress', 'awaiting_customer_approval', 'ready_for_printing', 'completed', 'cancelled')),
  notes          text not null default '',
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create index if not exists orders_user_idx on public.orders (user_id);

-- Customers can see their own enquiries once the submit-enquiry function stores user_id.
alter table public.enquiries add column if not exists user_id uuid references auth.users (id) on delete set null;
create index if not exists enquiries_user_idx on public.enquiries (user_id);

alter table public.portfolio_items add column if not exists description text not null default '';

-- Canva: server-only token storage (no client policies at all).
create table if not exists public.canva_oauth_states (
  state_hash        text primary key,
  user_id           uuid not null references auth.users (id) on delete cascade,
  code_verifier_enc text not null,
  created_at        timestamptz not null default now(),
  expires_at        timestamptz not null
);

create table if not exists public.canva_connections (
  user_id           uuid primary key references auth.users (id) on delete cascade,
  canva_user_id     text not null default '',
  display_name      text not null default '',
  scopes            text[] not null default '{}',
  access_token_enc  text not null,
  refresh_token_enc text not null,
  expires_at        timestamptz not null,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

create table if not exists public.canva_designs (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references auth.users (id) on delete cascade,
  canva_design_id text not null,
  title           text not null default '',
  service_id      text not null default '',
  edit_url        text not null default '',
  view_url        text not null default '',
  thumbnail_url   text not null default '',
  export_url      text not null default '',
  notes           text not null default '',
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  unique (user_id, canva_design_id)
);

-- Row level security
alter table public.service_categories enable row level security;
alter table public.services           enable row level security;
alter table public.orders             enable row level security;
alter table public.canva_oauth_states enable row level security;
alter table public.canva_connections  enable row level security;
alter table public.canva_designs      enable row level security;

create policy service_categories_read  on public.service_categories for select to anon, authenticated using (status = 'active' or public.is_studio_user());
create policy service_categories_write on public.service_categories for all    to authenticated using (public.is_studio_user()) with check (public.is_studio_user());
create policy services_read  on public.services for select to anon, authenticated using (status = 'active' or public.is_studio_user());
create policy services_write on public.services for all    to authenticated using (public.is_studio_user()) with check (public.is_studio_user());

create policy orders_read_own     on public.orders for select to authenticated using (user_id = auth.uid() or public.is_studio_user());
create policy orders_studio_write on public.orders for all    to authenticated using (public.is_studio_user()) with check (public.is_studio_user());

create policy canva_designs_read_own on public.canva_designs for select to authenticated using (user_id = auth.uid() or public.is_studio_user());
create policy canva_designs_delete_own on public.canva_designs for delete to authenticated using (user_id = auth.uid());

create policy enquiries_read_own on public.enquiries for select to authenticated using (user_id = auth.uid());

-- New public tables inherit broad default grants on Supabase. Row level security already denies writes, but the anonymous role
-- gets no write privileges at all on the studio-managed tables (defence in depth).
revoke insert, update, delete, truncate on public.service_categories, public.services from anon;
revoke all on public.orders from anon;

-- enquiries.user_id may only ever be set by the server (service role) from a verified login, or equal to the caller's own id.
-- The existing public INSERT policy stays untouched, so without this guard a visitor could file an enquiry under another customer's id.
create or replace function public.enquiries_guard_user_id() returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  if new.user_id is not null and new.user_id is distinct from auth.uid() and coalesce(auth.role(), '') <> 'service_role' then
    new.user_id := null;
  end if;
  return new;
end $$;
create trigger enquiries_guard_user_id before insert on public.enquiries for each row execute function public.enquiries_guard_user_id();

-- Token tables: nothing is granted to browser roles. Only the Edge Functions (service role) can touch them.
revoke all on public.canva_oauth_states from anon, authenticated;
revoke all on public.canva_connections  from anon, authenticated;
revoke insert, update on public.canva_designs from anon, authenticated;
revoke all on public.canva_designs from anon;

create trigger services_touch before update on public.services for each row execute function public.touch_updated_at();
create trigger orders_touch   before update on public.orders   for each row execute function public.touch_updated_at();

commit;
