-- Migration 014: Bulk Product Manager, stage 1 (database).
-- Additive only. No row is deleted; the 88 existing services keep showing exactly as before.
--
-- What it adds:
--  - services: a publishing workflow (draft .. published .. archived), price type (fixed / from / contact),
--    discount, availability, tags, keywords and SEO text, plus who approved and published.
--  - public.is_owner(): true only for the studio owner (admin_profiles.role = 'owner').
--  - A guard trigger on services, checked in the database (not only in the browser):
--      - only the owner may set or change any price field, approve or publish;
--      - new products start without a price unless the owner sets one;
--      - the old active/inactive status follows the workflow, so the public site keeps reading it unchanged.
--  - product_images: every original and edited version of a product picture (originals are never overwritten),
--    with a fingerprint (sha256) so the same picture is never uploaded twice.
--  - product_uploads: one row per uploaded file (uploaded, duplicate, failed) for the dashboard.
--  - A private storage bucket product-originals for the original pictures (studio users only, no overwrite).
-- Rollback file: 20261224_014_product_manager_rollback.sql

create or replace function public.is_owner()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admin_profiles where id = auth.uid() and role = 'owner');
$$;
revoke all on function public.is_owner() from public;
grant execute on function public.is_owner() to authenticated, service_role;

alter table public.services add column if not exists workflow_status text not null default 'published';
alter table public.services add column if not exists price_mode text not null default 'contact';
alter table public.services add column if not exists discount_percent numeric;
alter table public.services add column if not exists availability text not null default 'available';
alter table public.services add column if not exists tags text[] not null default '{}';
alter table public.services add column if not exists keywords text[] not null default '{}';
alter table public.services add column if not exists seo_title text not null default '';
alter table public.services add column if not exists seo_description text not null default '';
alter table public.services add column if not exists approved_by uuid references auth.users (id) on delete set null;
alter table public.services add column if not exists approved_at timestamptz;
alter table public.services add column if not exists published_at timestamptz;
alter table public.services add column if not exists created_by uuid references auth.users (id) on delete set null;

-- Existing rows: active = published (visible today), inactive = unpublished. Price type from the price already set.
update public.services set workflow_status = case when status = 'active' then 'published' else 'unpublished' end;
update public.services set price_mode = case when price_from is null or price_from <= 0 then 'contact' when price_is_fixed then 'fixed' else 'from' end;
update public.services set published_at = coalesce(published_at, updated_at) where workflow_status = 'published';

alter table public.services drop constraint if exists services_workflow_status_check;
alter table public.services add constraint services_workflow_status_check
  check (workflow_status in ('draft', 'image_processing', 'pending_approval', 'approved', 'published', 'unpublished', 'archived'));
alter table public.services drop constraint if exists services_price_mode_check;
alter table public.services add constraint services_price_mode_check check (price_mode in ('fixed', 'from', 'contact'));
alter table public.services drop constraint if exists services_discount_check;
alter table public.services add constraint services_discount_check check (discount_percent is null or (discount_percent > 0 and discount_percent <= 90));
alter table public.services drop constraint if exists services_availability_check;
alter table public.services add constraint services_availability_check check (availability in ('available', 'on_request', 'out_of_stock'));
alter table public.services drop constraint if exists services_seo_length_check;
alter table public.services add constraint services_seo_length_check check (char_length(seo_title) <= 120 and char_length(seo_description) <= 320);

create index if not exists services_workflow_idx on public.services (workflow_status, category_id);

create or replace function public.services_guard()
returns trigger language plpgsql set search_path = public as $$
declare
  -- Runs as the caller (not security definer), so current_user is the real role: the website's users are anon or
  -- authenticated; only server code (service_role) and the database admin are trusted to bypass the owner check.
  trusted boolean := current_user in ('service_role', 'postgres', 'supabase_admin');
  owner boolean := public.is_owner();
  price_changed boolean;
begin
  -- Price type and price must agree. "Contact for price" means no price; a price means fixed or from.
  if new.price_from is not null and new.price_from <= 0 then new.price_from := null; end if;
  if tg_op = 'UPDATE' and new.price_mode is distinct from old.price_mode then
    if new.price_mode = 'contact' then new.price_from := null; end if;
  elsif tg_op = 'UPDATE' and new.price_is_fixed is distinct from old.price_is_fixed and new.price_from is not null then
    new.price_mode := case when new.price_is_fixed then 'fixed' else 'from' end;
  end if;
  if new.price_from is null then new.price_mode := 'contact';
  elsif new.price_mode = 'contact' then new.price_mode := case when new.price_is_fixed then 'fixed' else 'from' end;
  end if;
  new.price_is_fixed := new.price_mode = 'fixed';

  if tg_op = 'INSERT' then
    price_changed := new.price_from is not null or new.discount_percent is not null;
  else
    price_changed := new.price_from is distinct from old.price_from or new.price_mode is distinct from old.price_mode
      or new.discount_percent is distinct from old.discount_percent or new.price_note is distinct from old.price_note;
  end if;
  if price_changed and not owner and not trusted then
    raise exception 'Only the studio owner can set or change prices.' using errcode = '42501';
  end if;

  -- The old active/inactive switch, if used on its own, moves the workflow; otherwise the workflow sets it.
  if tg_op = 'INSERT' and new.status = 'inactive' and new.workflow_status = 'published' then new.workflow_status := 'unpublished'; end if;
  if tg_op = 'UPDATE' and new.status is distinct from old.status and new.workflow_status is not distinct from old.workflow_status then
    new.workflow_status := case when new.status = 'active' then 'published' else 'unpublished' end;
  end if;
  if (tg_op = 'INSERT' or new.workflow_status is distinct from old.workflow_status) and new.workflow_status in ('approved', 'published') then
    if not owner and not trusted then
      raise exception 'Only the studio owner can approve or publish products.' using errcode = '42501';
    end if;
    if new.workflow_status = 'approved' then new.approved_by := auth.uid(); new.approved_at := now(); end if;
    if new.workflow_status = 'published' then new.published_at := now(); end if;
  end if;
  new.status := case when new.workflow_status = 'published' then 'active' else 'inactive' end;
  if tg_op = 'INSERT' and new.created_by is null then new.created_by := auth.uid(); end if;
  return new;
end;
$$;
revoke all on function public.services_guard() from public;
drop trigger if exists services_guard on public.services;
create trigger services_guard before insert or update on public.services for each row execute function public.services_guard();

create table if not exists public.product_images (
  id uuid primary key default gen_random_uuid(),
  service_id text references public.services (id) on delete set null,
  kind text not null default 'original' check (kind in ('original', 'edited', 'published')),
  version integer not null default 1 check (version >= 1),
  parent_id uuid references public.product_images (id) on delete set null,
  storage_bucket text not null check (storage_bucket in ('product-originals', 'public-assets')),
  storage_path text not null check (char_length(storage_path) between 3 and 300),
  file_name text not null default '' check (char_length(file_name) <= 200),
  sha256 text not null check (char_length(sha256) = 64),
  mime_type text not null check (mime_type in ('image/jpeg', 'image/png', 'image/webp')),
  size_bytes integer not null check (size_bytes > 0 and size_bytes <= 26214400),
  width integer check (width is null or width > 0),
  height integer check (height is null or height > 0),
  rights_confirmed boolean not null default false,
  is_primary boolean not null default false,
  note text not null default '' check (char_length(note) <= 500),
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (storage_bucket, storage_path)
);
-- One original per picture: the fingerprint is what makes re-uploads and retries safe.
create unique index if not exists product_images_original_sha_idx on public.product_images (sha256) where kind = 'original';
create index if not exists product_images_service_idx on public.product_images (service_id, kind, version);

create table if not exists public.product_uploads (
  id uuid primary key default gen_random_uuid(),
  batch_id uuid not null,
  file_name text not null default '' check (char_length(file_name) <= 200),
  sha256 text check (sha256 is null or char_length(sha256) = 64),
  status text not null check (status in ('uploaded', 'duplicate', 'failed')),
  error text not null default '' check (char_length(error) <= 500),
  image_id uuid references public.product_images (id) on delete set null,
  service_id text references public.services (id) on delete set null,
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists product_uploads_batch_idx on public.product_uploads (batch_id, created_at);
create index if not exists product_uploads_status_idx on public.product_uploads (status, created_at);

alter table public.product_images enable row level security;
alter table public.product_uploads enable row level security;

drop policy if exists product_images_studio_read on public.product_images;
create policy product_images_studio_read on public.product_images for select to authenticated using (public.is_studio_user());
drop policy if exists product_images_studio_insert on public.product_images;
create policy product_images_studio_insert on public.product_images for insert to authenticated with check (public.is_studio_user());
drop policy if exists product_images_studio_update on public.product_images;
create policy product_images_studio_update on public.product_images for update to authenticated using (public.is_studio_user()) with check (public.is_studio_user());
drop policy if exists product_images_owner_delete on public.product_images;
create policy product_images_owner_delete on public.product_images for delete to authenticated using (public.is_owner());
drop policy if exists product_uploads_studio on public.product_uploads;
create policy product_uploads_studio on public.product_uploads for all to authenticated using (public.is_studio_user()) with check (public.is_studio_user());

-- An image row's file never changes after upload: a new version is a new row.
create or replace function public.product_images_guard()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.storage_bucket is distinct from old.storage_bucket or new.storage_path is distinct from old.storage_path
     or new.sha256 is distinct from old.sha256 or new.kind is distinct from old.kind then
    raise exception 'A saved picture cannot be replaced; save a new version instead.' using errcode = '42501';
  end if;
  return new;
end;
$$;
drop trigger if exists product_images_guard on public.product_images;
create trigger product_images_guard before update on public.product_images for each row execute function public.product_images_guard();

revoke all on public.product_images, public.product_uploads from anon;
grant select, insert, update, delete on public.product_images, public.product_uploads to authenticated;
grant select, insert, update, delete on public.product_images, public.product_uploads to service_role;

do $$
begin
  if to_regclass('storage.buckets') is not null then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values ('product-originals', 'product-originals', false, 26214400, array['image/jpeg', 'image/png', 'image/webp'])
    on conflict (id) do nothing;
    execute 'drop policy if exists product_originals_studio_select on storage.objects';
    execute 'create policy product_originals_studio_select on storage.objects for select to authenticated using (bucket_id = ''product-originals'' and public.is_studio_user())';
    execute 'drop policy if exists product_originals_studio_insert on storage.objects';
    execute 'create policy product_originals_studio_insert on storage.objects for insert to authenticated with check (bucket_id = ''product-originals'' and public.is_studio_user())';
    execute 'drop policy if exists product_originals_owner_delete on storage.objects';
    execute 'create policy product_originals_owner_delete on storage.objects for delete to authenticated using (bucket_id = ''product-originals'' and public.is_owner())';
  end if;
end $$;
