-- Rollback for migration 002: restores the original open insert policy (check true).
begin;
drop policy if exists "enquiries insert" on public.enquiries;
create policy "enquiries insert" on public.enquiries
  for insert to public
  with check (true);
commit;
