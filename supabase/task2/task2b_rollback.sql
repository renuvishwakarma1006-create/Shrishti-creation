-- Rollback for Task 2B: restores the pre-lockdown (open) state recorded in the
-- handover: design_projects read/insert/update open, design_assets read/insert
-- open, design-previews bucket read/write/update open, studio-only delete.
begin;

do $$
declare r record;
begin
  for r in select policyname, tablename from pg_policies
           where schemaname = 'public' and tablename in ('design_projects', 'design_assets')
  loop
    execute format('drop policy %I on public.%I', r.policyname, r.tablename);
  end loop;
  for r in select policyname from pg_policies
           where schemaname = 'storage' and tablename = 'objects'
             and (coalesce(qual, '') like '%design-previews%' or coalesce(with_check, '') like '%design-previews%')
  loop
    execute format('drop policy %I on storage.objects', r.policyname);
  end loop;
end $$;

create policy "projects read"   on public.design_projects for select using (true);
create policy "projects insert" on public.design_projects for insert with check (true);
create policy "projects update" on public.design_projects for update using (true) with check (true);
create policy "assets read"     on public.design_assets   for select using (true);
create policy "assets insert"   on public.design_assets   for insert with check (true);
create policy "assets delete"   on public.design_assets   for delete using (public.is_studio_user());

grant select, insert, update on public.design_projects to anon, authenticated;
grant select, insert         on public.design_assets   to anon, authenticated;
grant delete                 on public.design_assets   to authenticated;
-- (authenticated had no DELETE on design_projects before 2B)
revoke delete on public.design_projects from authenticated;

create policy "previews read"   on storage.objects for select using (bucket_id = 'design-previews');
create policy "previews write"  on storage.objects for insert with check (bucket_id = 'design-previews');
create policy "previews update" on storage.objects for update using (bucket_id = 'design-previews');

commit;
