-- Rollback for migration 012. Pictures already uploaded stay in the bucket until the owner deletes them in the dashboard
-- (Storage, design-uploads); this file never deletes customer files.
do $$
begin
  if to_regclass('storage.objects') is not null then
    execute 'drop policy if exists design_uploads_studio_select on storage.objects';
  end if;
end $$;
alter table public.enquiries drop column if exists design_file;
