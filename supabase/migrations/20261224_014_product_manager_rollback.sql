-- Rollback for migration 014. Keeps every product row and its prices; removes only what 014 added.
-- Pictures already stored in the product-originals bucket stay there until the owner deletes them in the dashboard.
do $$
begin
  if to_regclass('storage.objects') is not null then
    execute 'drop policy if exists product_originals_studio_select on storage.objects';
    execute 'drop policy if exists product_originals_studio_insert on storage.objects';
    execute 'drop policy if exists product_originals_owner_delete on storage.objects';
  end if;
end $$;
drop table if exists public.product_uploads;
drop table if exists public.product_images;
drop function if exists public.product_images_guard();
drop trigger if exists services_guard on public.services;
drop function if exists public.services_guard();
drop index if exists public.services_workflow_idx;
alter table public.services drop constraint if exists services_workflow_status_check;
alter table public.services drop constraint if exists services_price_mode_check;
alter table public.services drop constraint if exists services_discount_check;
alter table public.services drop constraint if exists services_availability_check;
alter table public.services drop constraint if exists services_seo_length_check;
alter table public.services drop column if exists workflow_status, drop column if exists price_mode, drop column if exists discount_percent,
  drop column if exists availability, drop column if exists tags, drop column if exists keywords, drop column if exists seo_title,
  drop column if exists seo_description, drop column if exists approved_by, drop column if exists approved_at,
  drop column if exists published_at, drop column if exists created_by;
drop function if exists public.is_owner();
