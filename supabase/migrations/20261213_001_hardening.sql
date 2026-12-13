-- Migration 001 (PREPARED, NOT APPLIED): privilege hardening + settings seed.
-- Additive/reversible. Requires owner approval before it is applied to live.
-- 1) anon/authenticated lose TRUNCATE, TRIGGER, REFERENCES on public tables. PostgREST never exposes
--    TRUNCATE, so this only removes unused default privileges (defence in depth). SELECT/INSERT/UPDATE/DELETE
--    and every RLS policy are untouched.
-- 2) Seeds the single website_settings row from the values the site already shows (no overwrite if present).
begin;

do $$
declare t text;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('revoke truncate, trigger, references on public.%I from anon, authenticated', t);
  end loop;
end $$;

insert into public.website_settings
  (id, studio_name, tagline, whatsapp_number, phone, email, address_line1, address_line2, opening_hours, instagram_handle, instagram_url)
values
  ('default', 'Shrishti Creation Point', 'Your Ideas. Your Designs. Our Creativity.', '918435307499', '8435307499',
   'ShrishtiCreation99@gmail.com', 'Shri Nagar Colony', 'Shujalpur mandi, Madhya Pradesh 465333',
   'Monday to Saturday, 10:00 am - 7:00 pm', '@shrishti_creation_sjp', 'https://www.instagram.com/shrishti_creation_sjp')
on conflict (id) do nothing;

commit;
