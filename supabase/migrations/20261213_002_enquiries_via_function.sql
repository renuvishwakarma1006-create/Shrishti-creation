-- Migration 002 (PREPARED, NOT APPLIED): enquiries are inserted by the submit-enquiry Edge Function.
-- ORDER MATTERS: apply only AFTER (1) the submit-enquiry function is deployed and (2) the website version that
-- calls it is live. Applying it earlier would make the current direct insert fail with an RLS error.
-- Existing enquiry rows, the read/update/delete policies and every other table are untouched.
begin;
drop policy if exists "enquiries insert" on public.enquiries;
create policy "enquiries insert" on public.enquiries
  for insert to public
  with check (public.is_studio_user());
commit;
