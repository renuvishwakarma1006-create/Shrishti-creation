-- Rollback for migration 001: restores the Supabase default privileges and removes the seeded settings row
-- ONLY if it is still the untouched seed (so an owner edit is never deleted).
begin;
do $$
declare t text;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('grant truncate, trigger, references on public.%I to anon, authenticated', t);
  end loop;
end $$;
delete from public.website_settings
 where id = 'default' and tagline = 'Your Ideas. Your Designs. Our Creativity.' and phone = '8435307499';
commit;
