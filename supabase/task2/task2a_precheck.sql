-- READ-ONLY environment checks before applying 2A.
select
  version()                                                                        as postgres_version,
  (select rolbypassrls from pg_roles where rolname = 'postgres')                   as postgres_bypasses_rls,
  (select rolsuper     from pg_roles where rolname = 'postgres')                   as postgres_superuser,
  current_user                                                                     as running_as,
  (select string_agg(tgname, ',') from pg_trigger
     where tgrelid = 'public.design_projects'::regclass and not tgisinternal)      as triggers_on_design_projects,
  (select string_agg(indexname, ',') from pg_indexes
     where schemaname='public' and tablename='design_projects')                    as indexes_on_design_projects,
  (select count(1) from pg_proc p join pg_namespace n on n.oid=p.pronamespace
     where n.nspname='public' and p.proname in ('get_design_project_by_token','get_design_preview_by_token','save_design_project')) as name_clashes;
