-- Rollback for migration 001. Restores EXACTLY the privileges that existed on the live project before the
-- migration (captured from information_schema.role_table_grants on 2026-12-13), no more:
--   anon           : TRUNCATE, TRIGGER, REFERENCES on 8 tables (NOT on design_assets or design_projects)
--   authenticated  : TRUNCATE, TRIGGER, REFERENCES on all 10 tables
-- A table that no longer exists is skipped. Tables created after that date are not touched.
-- The seeded settings row is deleted only while it is still the untouched seed, so an owner edit survives.
-- Limitation: this restores the 2026-12-13 state. If privileges were changed by someone else in between,
-- those later changes are not reproduced.
begin;
do $$
declare
  t text;
begin
  foreach t in array array['admin_profiles','categories','enquiries','portfolio_items','product_print_options','products','templates','website_settings'] loop
    if to_regclass('public.' || t) is not null then
      execute format('grant truncate, trigger, references on public.%I to anon', t);
    end if;
  end loop;
  foreach t in array array['admin_profiles','categories','design_assets','design_projects','enquiries','portfolio_items','product_print_options','products','templates','website_settings'] loop
    if to_regclass('public.' || t) is not null then
      execute format('grant truncate, trigger, references on public.%I to authenticated', t);
    end if;
  end loop;
end $$;
delete from public.website_settings
 where id = 'default' and tagline = 'Your Ideas. Your Designs. Our Creativity.' and phone = '8435307499';
commit;
