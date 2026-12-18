-- Migration 012 (PREPARED, not applied): customers can send a picture of their own design with an enquiry.
-- Additive only: one text column with an empty default, and one PRIVATE storage bucket.
-- The bucket has NO policy for anonymous visitors. Pictures are written by the upload-design Edge Function
-- (service role) and read by studio users only, through short-lived signed links.
-- Rollback file: 20261218_012_own_design_upload_rollback.sql
alter table public.enquiries add column if not exists design_file text not null default '';

do $$
begin
  if to_regclass('storage.buckets') is not null then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values ('design-uploads', 'design-uploads', false, 5242880, array['image/png', 'image/jpeg', 'image/webp'])
    on conflict (id) do nothing;
    execute 'drop policy if exists design_uploads_studio_select on storage.objects';
    execute 'create policy design_uploads_studio_select on storage.objects for select to authenticated using (bucket_id = ''design-uploads'' and public.is_studio_user())';
  end if;
end $$;
