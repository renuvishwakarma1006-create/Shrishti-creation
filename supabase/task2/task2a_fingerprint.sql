-- READ-ONLY. Run before applying 2A and again after verification: the two outputs must be identical
-- (except that `functions_present` goes from 0 to 3 once 2A is applied).
select
  (select count(1) from public.design_projects)                                   as projects,
  (select md5(string_agg(md5(t::text), ',' order by t.id)) from public.design_projects t) as projects_md5,
  (select count(1) from public.design_assets)                                     as assets,
  (select md5(coalesce(string_agg(md5(t::text), ',' order by t.id), '')) from public.design_assets t) as assets_md5,
  (select count(1) from public.enquiries)                                         as enquiries,
  (select count(1) from storage.objects where bucket_id = 'design-previews')      as preview_objects,
  (select md5(string_agg(schemaname||'.'||tablename||'.'||policyname||'.'||cmd||'.'||coalesce(qual,'')||'.'||coalesce(with_check,''), '|' order by schemaname, tablename, policyname))
     from pg_policies where (schemaname='public' and tablename in ('design_projects','design_assets')) or (schemaname='storage' and tablename='objects')) as policies_md5,
  (select md5(coalesce(string_agg(grantee||'.'||table_name||'.'||privilege_type, '|' order by grantee, table_name, privilege_type), ''))
     from information_schema.role_table_grants where table_schema='public' and table_name in ('design_projects','design_assets')) as table_grants_md5,
  (select count(1) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public'
     and p.proname in ('get_design_project_by_token','get_design_preview_by_token','save_design_project')) as functions_present;
