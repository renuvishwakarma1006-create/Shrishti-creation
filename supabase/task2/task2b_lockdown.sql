-- ============================================================================
-- Task 2B (LOCKDOWN): close design_projects / design_assets / design-previews.
--
-- DO NOT APPLY until ALL of these are live and verified:
--   1. task2a_additive.sql (get_design_project_by_token / save_design_project)
--   2. the `design-preview` Edge Function
--   3. the new website build that uses them
-- Applying it earlier breaks the currently deployed site.
-- Rollback: task2b_rollback.sql.
-- ============================================================================
begin;

-- ---- design_projects: studio only ------------------------------------------
-- Drops EVERY existing policy on the table (whatever it is called on the live
-- database), then recreates studio-only ones.
do $$
declare r record;
begin
  for r in select policyname, tablename from pg_policies
           where schemaname = 'public' and tablename in ('design_projects', 'design_assets')
  loop
    execute format('drop policy %I on public.%I', r.policyname, r.tablename);
  end loop;
end $$;

alter table public.design_projects enable row level security;
alter table public.design_assets   enable row level security;

create policy "projects studio all" on public.design_projects
  for all to authenticated using (public.is_studio_user()) with check (public.is_studio_user());
create policy "assets studio all" on public.design_assets
  for all to authenticated using (public.is_studio_user()) with check (public.is_studio_user());

-- anon loses every direct privilege; customers use the token functions only.
revoke all on public.design_projects from anon;
revoke all on public.design_assets   from anon;
-- authenticated keeps its grants (RLS above still requires is_studio_user()).
-- Admin delete is needed for a future "delete design" UI:
grant select, insert, update, delete on public.design_projects to authenticated;
grant select, insert, update, delete on public.design_assets   to authenticated;

-- ---- design-previews bucket: studio only ------------------------------------
-- Removes every storage.objects policy that mentions the bucket (the live
-- names are not assumed), then adds studio-only ones. The Edge Function uses
-- the service role, which bypasses RLS, so customers never touch the bucket.
do $$
declare r record;
begin
  for r in select policyname from pg_policies
           where schemaname = 'storage' and tablename = 'objects'
             and (coalesce(qual, '') like '%design-previews%' or coalesce(with_check, '') like '%design-previews%')
  loop
    execute format('drop policy %I on storage.objects', r.policyname);
  end loop;
end $$;

create policy "previews studio read"   on storage.objects for select to authenticated
  using (bucket_id = 'design-previews' and public.is_studio_user());
create policy "previews studio write"  on storage.objects for insert to authenticated
  with check (bucket_id = 'design-previews' and public.is_studio_user());
create policy "previews studio update" on storage.objects for update to authenticated
  using (bucket_id = 'design-previews' and public.is_studio_user());
create policy "previews studio delete" on storage.objects for delete to authenticated
  using (bucket_id = 'design-previews' and public.is_studio_user());

commit;
