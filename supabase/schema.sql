-- ============================================================================
-- Shrishti Creation Point - Supabase schema  (FRESH / NEW DATABASES)
-- ----------------------------------------------------------------------------
-- Use THIS file to set up a brand-new, empty Supabase project: it creates every
-- table, the storage buckets and all Row Level Security policies.
--
-- EXISTING DATABASE? Do NOT run this file. Your live project already has the
-- tables below (with the same names), so run supabase/migration.sql instead -
-- that one only adds the objects you are still missing and never touches
-- existing tables or data.
--
-- Table names here match the live database exactly:
--   admin_profiles, categories, design_assets, design_projects, enquiries,
--   portfolio_items, product_print_options, templates, website_settings
--   plus the separate `products` catalogue table.
--
-- Column names match the row mappers in `src/lib/catalogService.ts` exactly.
-- ============================================================================
-- ------------------------------------------------------------------ extensions
create extension if not exists "pgcrypto";

-- ------------------------------------------------------------------ helpers
-- Every mutable table gets these two timestamps. `touch_updated_at` keeps them honest.
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ================================================================ 1. categories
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

-- ================================================================== 2. products
-- The main product catalogue (wedding cards, business cards, banners, ...).
-- Kept separate from templates, which holds the customisable designs.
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

-- ======================================================= 3. product_print_options
-- One row per printing question the designer configures for a product.
create table if not exists public.product_print_options (
  id            uuid primary key default gen_random_uuid(),
  product_id    text not null references public.products (id) on delete cascade,
  option_key    text not null,
  label         text not null,
  kind          text not null default 'choice' check (kind in ('quantity', 'choice', 'text')),
  required      boolean not null default false,
  choices       text[],
  placeholder   text,
  default_value text,
  unit          text,
  sort_order    integer not null default 0,
  unique (product_id, option_key)
);
create index if not exists print_options_product_idx on public.product_print_options (product_id);

-- ==================================================== 4. templates
-- Ready-made designs a customer selects and customises. `product_id` and
-- `category_id` are plain text references (no FK) - a template may exist before
-- or without a catalogue row.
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

-- ========================================================= 5. design_projects
-- A customer's own copy of a template. The master template row is never changed.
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

-- ========================================================== 6. design_assets
-- Files belonging to a project (uploaded customer images, generated previews).
create table if not exists public.design_assets (
  id           uuid primary key default gen_random_uuid(),
  project_id   uuid not null references public.design_projects (id) on delete cascade,
  kind         text not null default 'image',
  label        text not null default '',
  storage_path text not null default '',
  created_at   timestamptz not null default now()
);
create index if not exists design_assets_project_idx on public.design_assets (project_id);

-- ================================================================ 7. enquiries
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

-- ========================================================= 8. admin_profiles
-- Mirrors the studio's Supabase Auth users with an explicit role.
create table if not exists public.admin_profiles (
  id           uuid primary key references auth.users (id) on delete cascade,
  email        text not null,
  display_name text not null default '',
  role         text not null default 'designer' check (role in ('owner', 'designer')),
  created_at   timestamptz not null default now()
);

-- ======================================================= 9. website_settings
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

-- ======================================================== 10. portfolio_items
create table if not exists public.portfolio_items (
  id         text primary key,
  title      text not null,
  type       text not null default '',
  image      text not null default '',
  status     text not null default 'active' check (status in ('active', 'inactive')),
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

-- ------------------------------------------------------- updated_at triggers
drop trigger if exists categories_touch        on public.categories;
drop trigger if exists products_touch          on public.products;
drop trigger if exists templates_touch on public.templates;
drop trigger if exists projects_touch          on public.design_projects;

create trigger categories_touch        before update on public.categories        for each row execute function public.touch_updated_at();
create trigger products_touch          before update on public.products          for each row execute function public.touch_updated_at();
create trigger templates_touch before update on public.templates for each row execute function public.touch_updated_at();
create trigger projects_touch          before update on public.design_projects   for each row execute function public.touch_updated_at();

-- ============================================================================
-- Row Level Security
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

-- A signed-in user counts as a studio admin only when `admin_profiles` lists them.
-- SECURITY DEFINER so the membership lookup runs as the table owner and does not
-- recurse back through the admin_profiles RLS policies (`set search_path` pins it).
create or replace function public.is_studio_user()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.admin_profiles where id = auth.uid());
$$;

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
-- Only the studio can hard-delete. If projects must become private later, switch
-- to per-share authentication; that is a product decision, not done here.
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

-- ---- Bootstrapping the first admin ----------------------------------------
-- admin_profiles is only writable by an existing admin, so the very first row
-- must be inserted out-of-band. After creating the studio user in
-- Authentication -> Users, run (once, in the SQL editor):
--
--   insert into public.admin_profiles (id, email, display_name, role)
--   select id, email, 'Studio owner', 'owner'
--   from auth.users
--   where email = 'you@example.com'
--   on conflict (id) do nothing;
--
-- Until that row exists nothing in the dashboard can be saved - by design.

-- ============================================================================
-- Storage buckets
-- ============================================================================
insert into storage.buckets (id, name, public)
values ('public-assets', 'public-assets', true)
on conflict (id) do nothing;

insert into storage.buckets (id, name, public)
values ('design-previews', 'design-previews', false)
on conflict (id) do nothing;

insert into storage.buckets (id, name, public)
values ('design-documents', 'design-documents', false)
on conflict (id) do nothing;

-- Public bucket: anyone may read; only the studio may write.
drop policy if exists "public assets read"   on storage.objects;
drop policy if exists "public assets write"  on storage.objects;
drop policy if exists "public assets update" on storage.objects;
drop policy if exists "public assets delete" on storage.objects;

create policy "public assets read"   on storage.objects for select using (bucket_id = 'public-assets');
create policy "public assets write"  on storage.objects for insert with check (bucket_id = 'public-assets' and public.is_studio_user());
create policy "public assets update" on storage.objects for update using (bucket_id = 'public-assets' and public.is_studio_user());
create policy "public assets delete" on storage.objects for delete using (bucket_id = 'public-assets' and public.is_studio_user());

-- Private previews: written by the (anonymous) enquiry flow, read via signed URLs.
-- SECURITY NOTE: the SELECT and INSERT policies are deliberately permissive so the
-- browser can upload a preview and mint a signed URL for it (createSignedUrl needs
-- SELECT). Anyone who learns a `<project-uuid>/preview.png` path could read it, and
-- upsert is allowed. To lock this down, move the upload + signing step to a
-- Supabase Edge Function using the service role and then remove "previews read".
drop policy if exists "previews read"   on storage.objects;
drop policy if exists "previews write"  on storage.objects;
drop policy if exists "previews update" on storage.objects;

create policy "previews read"   on storage.objects for select using (bucket_id = 'design-previews');
create policy "previews write"  on storage.objects for insert with check (bucket_id = 'design-previews');
create policy "previews update" on storage.objects for update using (bucket_id = 'design-previews');

-- Private project documents: studio only.
drop policy if exists "documents read"  on storage.objects;
drop policy if exists "documents write" on storage.objects;

create policy "documents read"  on storage.objects for select using (bucket_id = 'design-documents' and public.is_studio_user());
create policy "documents write" on storage.objects for insert with check (bucket_id = 'design-documents' and public.is_studio_user());

-- ============================================================================
-- Table privileges (GRANTs)
-- ============================================================================
-- RLS controls WHICH ROWS a role may touch; a GRANT controls whether the role may
-- touch the TABLE at all. PostgREST connects as the low-privilege `anon` /
-- `authenticated` roles, so without these grants it fails with
-- `42501 permission denied for table ...` before RLS is even evaluated
-- (this is what caused "permission denied for table admin_profiles").
-- Every policy above stays enabled and still applies on top of these grants.

-- Public catalogue: anonymous visitors may read (RLS still hides non-active rows).
grant select on public.categories             to anon, authenticated;
grant select on public.products               to anon, authenticated;
grant select on public.product_print_options   to anon, authenticated;
grant select on public.templates       to anon, authenticated;
grant select on public.portfolio_items         to anon, authenticated;
grant select on public.website_settings        to anon, authenticated;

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

-- Rebuild PostgREST's schema cache so the new privileges take effect immediately.
notify pgrst, 'reload schema';
