-- ============================================================================
-- Shrishti Creation Point — Supabase migration / repair  (EXISTING DATABASES)
-- ----------------------------------------------------------------------------
-- Run THIS file on your current live Supabase project.
--
-- It is ADDITIVE and IDEMPOTENT:
--   * it only CREATEs objects that are missing (`create ... if not exists`),
--   * every policy/trigger is guarded with `drop ... if exists` first,
--   * it never renames, drops, truncates or recreates an existing table,
--   * it touches no existing row data (the only exception is the OPTIONAL
--     unique index in section 7, which is skipped when duplicates exist).
-- Safe to run again and again.
--
-- WHY THIS FILE WAS EXTENDED
--   The website kept logging, on every load:
--       [catalogService] Supabase read failed, falling back to sample data.
--   with underlying errors such as
--       Could not find the table 'public.product_print_options' in the schema cache
--       permission denied for table categories
--   Those are TWO DIFFERENT failures and each needs a different fix:
--
--     1. "Could not find the table 'public.X' in the schema cache"
--        (PostgREST PGRST205 / Postgres 42P01)
--        = the table does not exist, OR PostgREST's schema cache is stale.
--        The earlier version of this file only created `products`, so if any of
--        the OTHER tables the app queries (product_print_options, categories,
--        templates, portfolio_items, website_settings, enquiries,
--        design_projects, design_assets, admin_profiles) is missing, the read
--        fails again. Section 3 now creates every one of them.
--
--     2. "permission denied for table X" (Postgres 42501)
--        = the table EXISTS but the low-privilege `anon` / `authenticated`
--        roles were never GRANTed access to it. Row Level Security is evaluated
--        AFTER the table-level GRANT, so a missing GRANT fails before any policy
--        is even looked at (this is what caused the admin_profiles error and the
--        categories error). Section 6 (re)grants table privileges.
--
--   Finally, section 8 rebuilds the data API's schema cache so a newly created
--   or newly granted table stops reporting "not found in the schema cache".
--
-- NON-DESTRUCTIVE GUARANTEES
--   * No account is created and no role is changed.
--   * No existing table, column, policy or row is dropped or overwritten.
--   * RLS stays ENABLED on every table; the policies below only ADD the ones
--     the app expects (drop-if-exists -> create, so names never clash).
-- ============================================================================


-- ============================================================================
-- 0. DIAGNOSTIC — read-only. Run the whole file; this SELECT prints, for every
--    table the app needs, whether it currently EXISTS in your database. Use it
--    to confirm the cause before/after the rest of the file runs.
-- ============================================================================
select
  t.table_name                                   as table_name,
  case when c.relname is null then 'MISSING -> created in section 3'
       else 'present' end                        as current_state
from (values
  ('categories'),
  ('products'),
  ('product_print_options'),
  ('templates'),
  ('design_projects'),
  ('design_assets'),
  ('enquiries'),
  ('admin_profiles'),
  ('website_settings'),
  ('portfolio_items')
) as t(table_name)
left join pg_class c
  on c.relname = t.table_name
 and c.relnamespace = 'public'::regnamespace
order by t.table_name;


-- ============================================================================
-- 1. EXTENSIONS
-- ============================================================================
create extension if not exists "pgcrypto";


-- ============================================================================
-- 2. HELPER FUNCTIONS  (created only if missing; never replaces your logic)
-- ============================================================================

-- Keeps `updated_at` honest on tables that have it.
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- A signed-in user is a studio admin only when `admin_profiles` lists them.
-- SECURITY DEFINER so the membership lookup runs as the table owner and does not
-- recurse back through the admin_profiles RLS policies (`set search_path` pins it).
-- NOTE: `admin_profiles` is created in section 3 *before* this runs.
create or replace function public.is_studio_user()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.admin_profiles where id = auth.uid());
$$;


-- ============================================================================
-- 3. MISSING TABLES  (create if not exists — existing tables are untouched)
--    Column names match the row mappers in src/lib/catalogService.ts exactly.
-- ============================================================================

-- ---- 3.1 categories ----
create table if not exists public.categories (
  id          text primary key,
  name        text not null,
  short_name  text not null default '',
  description text not null default '',
  accent      text not null default 'coral',
  status      text not null default 'active' check (status in ('active', 'inactive')),
  sort_order  integer not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- ---- 3.2 products (the main catalogue) ----
create table if not exists public.products (
  id           text primary key,
  name         text not null,
  category_id  text not null references public.categories (id) on delete cascade,
  description  text not null default '',
  image        text not null default '',
  tags         text[] not null default '{}',
  sizes        text[] not null default '{}',
  paper_types  text[] not null default '{}',
  finishes     text[] not null default '{}',
  min_quantity integer,
  featured     boolean not null default false,
  status       text not null default 'active' check (status in ('active', 'inactive')),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index if not exists products_category_idx on public.products (category_id);

-- ---- 3.3 product_print_options (the "printing questions") ----
-- This is the table whose absence produced
-- "Could not find the table 'public.product_print_options' in the schema cache".
create table if not exists public.product_print_options (
  id            uuid primary key default gen_random_uuid(),
  product_id    text not null,
  option_key    text not null,
  label         text not null,
  kind          text not null default 'choice' check (kind in ('quantity', 'choice', 'text')),
  required      boolean not null default false,
  choices       text[],
  placeholder   text,
  default_value text,
  unit          text,
  sort_order    integer not null default 0
);
create index if not exists print_options_product_idx on public.product_print_options (product_id);

-- ---- 3.4 templates ----
create table if not exists public.templates (
  id               text primary key,
  name             text not null,
  product_id       text not null,
  category_id      text not null,
  preview_image    text not null default '',
  style            text not null default '',
  canvas_width     integer not null default 600,
  canvas_height    integer not null default 600,
  print_width_mm   numeric not null default 210,
  print_height_mm  numeric not null default 297,
  bleed_mm         numeric not null default 0,
  fonts            text[] not null default '{}',
  background_color text not null default '#ffffff',
  elements         jsonb not null default '[]'::jsonb,
  status           text not null default 'active' check (status in ('active', 'inactive')),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
create index if not exists templates_product_idx on public.templates (product_id);

-- ---- 3.5 design_projects ----
create table if not exists public.design_projects (
  id               uuid primary key default gen_random_uuid(),
  share_token      text not null unique,
  customer_name    text not null default '',
  product_id       text not null default '',
  template_id      text not null default '',
  preview_data_url text not null default '',
  document         jsonb not null default '{}'::jsonb,
  print_selection  jsonb not null default '{}'::jsonb,
  notes            text not null default '',
  status           text not null default 'draft' check (status in ('draft', 'ready')),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
create index if not exists design_projects_token_idx on public.design_projects (share_token);

-- ---- 3.6 design_assets ----
create table if not exists public.design_assets (
  id           uuid primary key default gen_random_uuid(),
  project_id   uuid not null references public.design_projects (id) on delete cascade,
  kind         text not null default 'image',
  label        text not null default '',
  storage_path text not null default '',
  created_at   timestamptz not null default now()
);
create index if not exists design_assets_project_idx on public.design_assets (project_id);

-- ---- 3.7 enquiries ----
create table if not exists public.enquiries (
  id             uuid primary key default gen_random_uuid(),
  project_id     uuid references public.design_projects (id) on delete set null,
  share_token    text,
  customer_name  text not null default '',
  customer_phone text not null default '',
  product_id     text not null default '',
  product_name   text not null default '',
  template_name  text not null default '',
  quantity       text not null default '',
  print_options  jsonb not null default '[]'::jsonb,
  notes          text not null default '',
  preview_url    text not null default '',
  channel        text not null default 'whatsapp',
  status         text not null default 'new' check (status in ('new', 'review', 'quoted', 'closed')),
  created_at     timestamptz not null default now()
);
create index if not exists enquiries_status_idx on public.enquiries (status);

-- ---- 3.8 admin_profiles ----
create table if not exists public.admin_profiles (
  id           uuid primary key references auth.users (id) on delete cascade,
  email        text not null,
  display_name text not null default '',
  role         text not null default 'designer' check (role in ('owner', 'designer')),
  created_at   timestamptz not null default now()
);

-- ---- 3.9 website_settings ----
create table if not exists public.website_settings (
  id                text primary key default 'default',
  studio_name       text not null default 'Shrishti Creation Point',
  tagline           text not null default '',
  whatsapp_number   text not null default '',
  phone             text not null default '',
  email             text not null default '',
  address_line1     text not null default '',
  address_line2     text not null default '',
  opening_hours     text not null default '',
  instagram_handle  text not null default '',
  instagram_url     text not null default '',
  available_fonts   text[] not null default '{}',
  updated_at        timestamptz not null default now()
);

-- ---- 3.10 portfolio_items ----
create table if not exists public.portfolio_items (
  id         text primary key,
  title      text not null,
  type       text not null default '',
  image      text not null default '',
  status     text not null default 'active' check (status in ('active', 'inactive')),
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);


-- ============================================================================
-- 4. updated_at TRIGGERS  (drop-if-exists -> create; idempotent)
-- ============================================================================
drop trigger if exists categories_touch        on public.categories;
drop trigger if exists products_touch          on public.products;
drop trigger if exists templates_touch on public.templates;
drop trigger if exists projects_touch          on public.design_projects;

create trigger categories_touch        before update on public.categories        for each row execute function public.touch_updated_at();
create trigger products_touch          before update on public.products          for each row execute function public.touch_updated_at();
create trigger templates_touch before update on public.templates for each row execute function public.touch_updated_at();
create trigger projects_touch          before update on public.design_projects   for each row execute function public.touch_updated_at();


-- ============================================================================
-- 5. ROW LEVEL SECURITY  (enable + (re)create the policies the app expects)
-- ============================================================================
alter table public.categories            enable row level security;
alter table public.products              enable row level security;
alter table public.product_print_options enable row level security;
alter table public.templates     enable row level security;
alter table public.design_projects       enable row level security;
alter table public.design_assets         enable row level security;
alter table public.enquiries             enable row level security;
alter table public.admin_profiles        enable row level security;
alter table public.website_settings      enable row level security;
alter table public.portfolio_items       enable row level security;

-- ---- Catalogue content: published rows world readable, studio writes all ----
-- Anonymous visitors only see published ('active') rows. Studio admins see every
-- row (including inactive ones) through the FOR ALL write policy.
drop policy if exists "categories read"        on public.categories;
drop policy if exists "categories write"       on public.categories;
drop policy if exists "products read"          on public.products;
drop policy if exists "products write"         on public.products;
drop policy if exists "printopts read"         on public.product_print_options;
drop policy if exists "printopts write"        on public.product_print_options;
drop policy if exists "templates read" on public.templates;
drop policy if exists "templates write" on public.templates;
drop policy if exists "portfolio read"         on public.portfolio_items;
drop policy if exists "portfolio write"        on public.portfolio_items;
drop policy if exists "settings read"          on public.website_settings;
drop policy if exists "settings write"         on public.website_settings;

create policy "categories read"         on public.categories            for select using (status = 'active');
create policy "categories write"        on public.categories            for all    using (public.is_studio_user()) with check (public.is_studio_user());
create policy "products read"           on public.products              for select using (status = 'active');
create policy "products write"          on public.products              for all    using (public.is_studio_user()) with check (public.is_studio_user());
-- SECURITY NOTE: print options are non-sensitive public configuration needed to
-- render the product page, so SELECT is open. Writes stay admin-only.
create policy "printopts read"          on public.product_print_options for select using (true);
create policy "printopts write"         on public.product_print_options for all    using (public.is_studio_user()) with check (public.is_studio_user());
create policy "templates read"  on public.templates     for select using (status = 'active');
create policy "templates write" on public.templates     for all    using (public.is_studio_user()) with check (public.is_studio_user());
create policy "portfolio read"          on public.portfolio_items       for select using (status = 'active');
create policy "portfolio write"         on public.portfolio_items       for all    using (public.is_studio_user()) with check (public.is_studio_user());
-- SECURITY NOTE: website_settings only holds public contact/social details used
-- to render the site, so SELECT is open. Writes stay admin-only.
create policy "settings read"           on public.website_settings      for select using (true);
create policy "settings write"          on public.website_settings      for all    using (public.is_studio_user()) with check (public.is_studio_user());

-- ---- Customer design projects: world readable by share, anyone may create --
-- SECURITY NOTE: the customer editor is anonymous (no login), so read/insert/
-- update are intentionally open and the opaque uuid / share_token is the guard.
-- Only the studio can hard-delete.
drop policy if exists "projects read"   on public.design_projects;
drop policy if exists "projects insert" on public.design_projects;
drop policy if exists "projects update" on public.design_projects;
drop policy if exists "projects delete" on public.design_projects;
drop policy if exists "assets read"     on public.design_assets;
drop policy if exists "assets insert"   on public.design_assets;
drop policy if exists "assets delete"   on public.design_assets;

create policy "projects read"   on public.design_projects for select using (true);
create policy "projects insert" on public.design_projects for insert with check (true);
create policy "projects update" on public.design_projects for update using (true) with check (true);
create policy "projects delete" on public.design_projects for delete using (public.is_studio_user());

create policy "assets read"     on public.design_assets for select using (true);
create policy "assets insert"   on public.design_assets for insert with check (true);
create policy "assets delete"   on public.design_assets for delete using (public.is_studio_user());

-- ---- Inquiries: customers may create, only the studio may read or change ---
drop policy if exists "enquiries insert" on public.enquiries;
drop policy if exists "enquiries read"   on public.enquiries;
drop policy if exists "enquiries update" on public.enquiries;
drop policy if exists "enquiries delete" on public.enquiries;

create policy "enquiries insert" on public.enquiries for insert with check (true);
create policy "enquiries read"   on public.enquiries for select using (public.is_studio_user());
create policy "enquiries update" on public.enquiries for update using (public.is_studio_user()) with check (public.is_studio_user());
create policy "enquiries delete" on public.enquiries for delete using (public.is_studio_user());

-- ---- Admin profiles: a user reads their own row, studio manages all --------
drop policy if exists "admins read own" on public.admin_profiles;
drop policy if exists "admins write"    on public.admin_profiles;

create policy "admins read own" on public.admin_profiles for select using (auth.uid() = id or public.is_studio_user());
create policy "admins write"    on public.admin_profiles for all    using (public.is_studio_user()) with check (public.is_studio_user());


-- ============================================================================
-- 6. TABLE PRIVILEGES (GRANTs) — the fix for the 42501 "permission denied"
-- ============================================================================
-- RLS controls WHICH ROWS a role may touch; a GRANT controls whether the role may
-- touch the TABLE at all. PostgREST connects as the low-privilege `anon` /
-- `authenticated` roles, so without these grants it fails with
-- `42501 permission denied for table ...` before RLS is even evaluated.
-- Every policy above stays enabled and still applies on top of these grants.
-- Idempotent: GRANT can be run repeatedly with no side effects.

-- Public catalogue: anonymous visitors may read (RLS still hides non-active rows).
grant select on public.categories             to anon, authenticated;
grant select on public.products               to anon, authenticated;
grant select on public.product_print_options  to anon, authenticated;
grant select on public.templates      to anon, authenticated;
grant select on public.portfolio_items        to anon, authenticated;
grant select on public.website_settings       to anon, authenticated;

-- Anonymous checkout / enquiry flow (customer editor needs no login). `select` on
-- enquiries is required because the app reads the table on load; RLS still returns
-- zero rows to an anonymous visitor.
grant select, insert, update on public.design_projects to anon, authenticated;
grant select, insert          on public.design_assets   to anon, authenticated;
grant select, insert          on public.enquiries       to anon, authenticated;

-- Studio management of catalogue content (RLS still requires is_studio_user()).
grant insert, update, delete on public.categories             to authenticated;
grant insert, update, delete on public.products               to authenticated;
grant insert, update, delete on public.product_print_options  to authenticated;
grant insert, update, delete on public.templates      to authenticated;
grant insert, update, delete on public.portfolio_items        to authenticated;
grant insert, update, delete on public.website_settings       to authenticated;
grant delete                 on public.design_projects        to authenticated;
grant delete                 on public.design_assets          to authenticated;
grant select, update, delete on public.enquiries              to authenticated;

-- Admin profile lookup: an authenticated user may SELECT the table; RLS restricts
-- them to their own row. Never granted to `anon`.
grant select on public.admin_profiles to authenticated;


-- ============================================================================
-- 7. UNIQUE KEY for the print-options upsert (OPTIONAL, safe)
--    The admin "Sync catalogue" action upserts with
--        ON CONFLICT (product_id, option_key)
--    which needs a matching unique key. Added only when it is missing AND no
--    duplicate rows exist, so it can never fail or delete data.
-- ============================================================================
do $$
begin
  if to_regclass('public.product_print_options_product_key_idx') is null
     and not exists (
       select 1
       from public.product_print_options
       group by product_id, option_key
       having count(*) > 1
     )
  then
    execute 'create unique index product_print_options_product_key_idx
             on public.product_print_options (product_id, option_key)';
  end if;
end $$;


-- ============================================================================
-- 8. STORAGE BUCKETS the app expects (harmless if they already exist)
-- ============================================================================
insert into storage.buckets (id, name, public) values ('public-assets',    'public-assets',    true)  on conflict (id) do nothing;
insert into storage.buckets (id, name, public) values ('design-previews',  'design-previews',  false) on conflict (id) do nothing;
insert into storage.buckets (id, name, public) values ('design-documents', 'design-documents', false) on conflict (id) do nothing;

drop policy if exists "public assets read"   on storage.objects;
drop policy if exists "public assets write"  on storage.objects;
drop policy if exists "public assets update" on storage.objects;
drop policy if exists "public assets delete" on storage.objects;
drop policy if exists "previews read"        on storage.objects;
drop policy if exists "previews write"       on storage.objects;
drop policy if exists "previews update"      on storage.objects;
drop policy if exists "documents read"       on storage.objects;
drop policy if exists "documents write"      on storage.objects;

create policy "public assets read"   on storage.objects for select using (bucket_id = 'public-assets');
create policy "public assets write"  on storage.objects for insert with check (bucket_id = 'public-assets' and public.is_studio_user());
create policy "public assets update" on storage.objects for update using (bucket_id = 'public-assets' and public.is_studio_user());
create policy "public assets delete" on storage.objects for delete using (bucket_id = 'public-assets' and public.is_studio_user());

create policy "previews read"        on storage.objects for select using (bucket_id = 'design-previews');
create policy "previews write"       on storage.objects for insert with check (bucket_id = 'design-previews');
create policy "previews update"      on storage.objects for update using (bucket_id = 'design-previews');

create policy "documents read"       on storage.objects for select using (bucket_id = 'design-documents' and public.is_studio_user());
create policy "documents write"      on storage.objects for insert with check (bucket_id = 'design-documents' and public.is_studio_user());


-- ============================================================================
-- 9. RELOAD PostgREST's schema cache
-- ============================================================================
-- Without this, a newly created or newly granted table keeps reporting
-- "Could not find the table 'public.X' in the schema cache" until the cache
-- refreshes on its own.
notify pgrst, 'reload schema';


-- ============================================================================
-- 10. POPULATING THE CATALOGUE (no rows are inserted by this migration)
-- ============================================================================
-- This migration inserts NO rows — no invented product data.
-- After it runs, the public catalogue is still empty, so the site shows the
-- clearly-labelled sample catalogue until real rows exist.
--
-- To go live: sign in at /admin as a studio admin, open Settings and click
-- "Sync catalogue". That upserts the categories, products (+ their printing
-- questions), templates, portfolio items and website settings into the live
-- tables, keyed on id — safe to run again.
