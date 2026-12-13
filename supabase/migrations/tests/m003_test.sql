-- Scratch-Postgres test for migration 003. Stubs stand in for the live Supabase pieces migration 003 depends on.
create role anon nologin; create role authenticated nologin;
create schema auth;
create table auth.users(id uuid primary key);
create table public.admin_profiles(id uuid primary key references auth.users(id));
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.sub', true),'')::uuid $$;
create function public.is_studio_user() returns boolean language sql stable security definer set search_path='' as $$ select exists (select 1 from public.admin_profiles a where a.id = auth.uid()) $$;
create function auth.role() returns text language sql stable as $$ select nullif(current_setting('request.jwt.role', true),'') $$;
create function public.touch_updated_at() returns trigger language plpgsql as $$ begin new.updated_at=now(); return new; end $$;
create table public.enquiries(id uuid primary key default gen_random_uuid(), project_id uuid, share_token text, customer_name text default '', customer_phone text, product_id text, product_name text, template_name text, quantity text, print_options jsonb, notes text, preview_url text, channel text, status text default 'new', created_at timestamptz default now());
create table public.portfolio_items(id text primary key, title text);
insert into auth.users values ('00000000-0000-0000-0000-00000000000a'),('00000000-0000-0000-0000-00000000000b'),('00000000-0000-0000-0000-0000000000ad');
insert into public.admin_profiles values ('00000000-0000-0000-0000-0000000000ad');
insert into public.enquiries(customer_name) values ('existing');
insert into public.portfolio_items values ('p1','existing');
grant usage on schema public, auth to anon, authenticated;
-- Supabase gives anon/authenticated all privileges on new public tables by default; mimic that so the revokes are tested.
alter default privileges in schema public grant all on tables to anon, authenticated;
grant select on public.admin_profiles to authenticated;
grant execute on function public.is_studio_user() to anon, authenticated;
grant select, insert on public.enquiries to anon, authenticated;
grant select, insert, update, delete on public.portfolio_items to authenticated;
alter table public.enquiries enable row level security;
create policy enq_ins on public.enquiries for insert with check (true);
create policy enq_studio on public.enquiries for select to authenticated using (public.is_studio_user());
create or replace function pg_temp.snap() returns text language sql as $$
  select md5(
    coalesce((select string_agg(table_name||'.'||column_name||':'||data_type||':'||is_nullable||':'||coalesce(column_default,''), ',' order by table_name, column_name) from information_schema.columns where table_schema='public'),'') ||
    coalesce((select string_agg(tablename||'.'||policyname||':'||cmd||':'||coalesce(qual,'')||':'||coalesce(with_check,''), ',' order by tablename, policyname) from pg_policies where schemaname='public'),'') ||
    coalesce((select string_agg(indexname, ',' order by indexname) from pg_indexes where schemaname='public'),'') ||
    coalesce((select string_agg(c.relname||'.'||t.tgname, ',' order by c.relname, t.tgname) from pg_trigger t join pg_class c on c.oid=t.tgrelid join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and not t.tgisinternal),'') ||
    coalesce((select string_agg(p.proname, ',' order by p.proname) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public'),'') ||
    coalesce((select string_agg(c.relname||':'||coalesce(c.relacl::text,''), ',' order by c.relname) from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relkind='r'),'') ||
    coalesce((select string_agg(c.relname||':'||c.relrowsecurity::text, ',' order by c.relname) from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relkind='r'),'') ||
    coalesce((select string_agg(md5(e::text), ',' order by e::text) from public.enquiries e),'') ||
    coalesce((select string_agg(md5(p::text), ',' order by p::text) from public.portfolio_items p),'')
  ) $$;
select pg_temp.snap() as s0 \gset
\i ../20261214_003_services_canva.sql
\i ../20261214_003_services_canva_rollback.sql
create or replace function pg_temp.t(name text, ok boolean) returns void language plpgsql as $$ begin raise notice '% %', case when ok then 'PASS' else 'FAIL' end, name; end $$;
select pg_temp.t('ROLLBACK RIGHT AFTER APPLY RESTORES THE EXACT ORIGINAL SCHEMA (tables, columns, policies, indexes, triggers, functions, grants, RLS flags) AND ALL ROW DATA', pg_temp.snap() = :'s0');
\i ../20261214_003_services_canva.sql
create or replace function pg_temp.t(name text, ok boolean) returns void language plpgsql as $$ begin raise notice '% %', case when ok then 'PASS' else 'FAIL' end, name; end $$;
insert into public.service_categories(id,name) values ('c1','Cat'),('c2','Hidden');
update public.service_categories set status='inactive' where id='c2';
insert into public.services(id,category_id,title,price_from) values ('s1','c1','Svc',500),('s2','c1','Off',null);
update public.services set status='inactive' where id='s2';
insert into public.orders(user_id,service_title) values ('00000000-0000-0000-0000-00000000000a','A order'),('00000000-0000-0000-0000-00000000000b','B order');
insert into public.canva_designs(user_id,canva_design_id,title) values ('00000000-0000-0000-0000-00000000000a','D1','A design'),('00000000-0000-0000-0000-00000000000b','D2','B design');
insert into public.canva_connections(user_id,access_token_enc,refresh_token_enc,expires_at) values ('00000000-0000-0000-0000-00000000000a','x','y',now());
insert into public.canva_oauth_states values ('h','00000000-0000-0000-0000-00000000000a','v',now(),now());
set request.jwt.role = 'service_role';
insert into public.enquiries(customer_name,user_id) values ('A enq','00000000-0000-0000-0000-00000000000a'),('B enq','00000000-0000-0000-0000-00000000000b');
set request.jwt.role = '';

-- anonymous visitor
set role anon;
select pg_temp.t('anon sees only active services', (select count(*) from public.services)=1);
select pg_temp.t('anon sees only active categories', (select count(*) from public.service_categories)=1);
do $$ begin perform 1 from public.orders; raise notice 'FAIL anon reads orders'; exception when insufficient_privilege then raise notice 'PASS anon has no privilege on orders'; end $$;
do $$ begin perform 1 from public.canva_connections; raise notice 'FAIL anon reads canva_connections'; exception when insufficient_privilege then raise notice 'PASS anon blocked from canva_connections'; end $$;
do $$ begin perform 1 from public.canva_oauth_states; raise notice 'FAIL anon reads oauth states'; exception when insufficient_privilege then raise notice 'PASS anon blocked from canva_oauth_states'; end $$;
do $$ begin insert into public.services(id,category_id,title) values ('x','c1','x'); raise notice 'FAIL anon wrote a service'; exception when others then raise notice 'PASS anon cannot write services'; end $$;
reset role;

-- customer A
set role authenticated; set request.jwt.sub = '00000000-0000-0000-0000-00000000000a';
select pg_temp.t('customer A sees only own orders', (select count(*) from public.orders)=1);
select pg_temp.t('customer A sees only own canva designs', (select count(*) from public.canva_designs)=1);
select pg_temp.t('customer A sees only own enquiries', (select count(*) from public.enquiries)=1);
do $$ begin perform 1 from public.canva_connections; raise notice 'FAIL customer reads canva_connections'; exception when insufficient_privilege then raise notice 'PASS customer blocked from canva_connections (tokens)'; end $$;
do $$ begin insert into public.canva_designs(user_id,canva_design_id) values ('00000000-0000-0000-0000-00000000000a','FAKE'); raise notice 'FAIL customer inserted canva design'; exception when others then raise notice 'PASS customer cannot insert canva_designs'; end $$;
do $$ declare n int; begin update public.orders set status='completed'; get diagnostics n = row_count; raise notice '% customer cannot update orders (rows changed: %)', case when n=0 then 'PASS' else 'FAIL' end, n; exception when others then raise notice 'PASS customer cannot update orders'; end $$;
do $$ declare n int; begin delete from public.canva_designs where canva_design_id='D2'; get diagnostics n = row_count; raise notice '% customer cannot delete another customers design', case when n=0 then 'PASS' else 'FAIL' end; end $$;
do $$ declare n int; begin delete from public.canva_designs where canva_design_id='D1'; get diagnostics n = row_count; raise notice '% customer can delete own design', case when n=1 then 'PASS' else 'FAIL' end; end $$;
reset role;

-- user_id spoofing guard on the existing public INSERT policy
set role authenticated; set request.jwt.sub = '00000000-0000-0000-0000-00000000000a';
insert into public.enquiries(customer_name,user_id) values ('spoof by A for B','00000000-0000-0000-0000-00000000000b');
insert into public.enquiries(customer_name,user_id) values ('A own','00000000-0000-0000-0000-00000000000a');
reset role;
select pg_temp.t('guard: customer cannot file an enquiry under another customer id (user_id cleared)', (select user_id is null from public.enquiries where customer_name='spoof by A for B'));
select pg_temp.t('guard: customer can file under own id', (select user_id is not null from public.enquiries where customer_name='A own'));
set role anon; set request.jwt.sub = '';
insert into public.enquiries(customer_name,user_id) values ('anon spoof','00000000-0000-0000-0000-00000000000b');
reset role;
select pg_temp.t('guard: anonymous visitor cannot set user_id', (select user_id is null from public.enquiries where customer_name='anon spoof'));
set request.jwt.role = 'service_role';
insert into public.enquiries(customer_name,user_id) values ('server linked','00000000-0000-0000-0000-00000000000b');
set request.jwt.role = '';
select pg_temp.t('guard: server (service role) can link an enquiry to a verified user', (select user_id is not null from public.enquiries where customer_name='server linked'));
set role authenticated; set request.jwt.sub = '00000000-0000-0000-0000-00000000000b';
select pg_temp.t('customer B sees only the enquiries genuinely linked to B (2: own + server-linked)', (select count(*) from public.enquiries)=2);
reset role;
set role anon;
do $$ begin insert into public.orders(service_title) values ('x'); raise notice 'FAIL anon inserted order'; exception when others then raise notice 'PASS anon has no write on orders'; end $$;
do $$ begin delete from public.services; raise notice 'FAIL anon delete services privilege'; exception when insufficient_privilege then raise notice 'PASS anon has no delete privilege on services'; end $$;
reset role;

-- studio
set role authenticated; set request.jwt.sub = '00000000-0000-0000-0000-0000000000ad';
select pg_temp.t('studio sees all orders', (select count(*) from public.orders)=2);
select pg_temp.t('studio sees inactive services', (select count(*) from public.services)=2);
do $$ begin update public.services set price_from=750 where id='s1'; raise notice 'PASS studio can update price'; exception when others then raise notice 'FAIL studio update price'; end $$;
do $$ begin update public.services set price_from=-5 where id='s1'; raise notice 'FAIL negative price accepted'; exception when check_violation then raise notice 'PASS negative price rejected'; end $$;
reset role;
select pg_temp.t('existing enquiry kept', (select count(*) from public.enquiries where customer_name='existing')=1);
select pg_temp.t('existing portfolio kept, new column defaulted', (select description from public.portfolio_items where id='p1')='');

\i ../20261214_003_services_canva_rollback.sql
select pg_temp.t('rollback removed services', to_regclass('public.services') is null);
select pg_temp.t('rollback removed canva tables', to_regclass('public.canva_connections') is null and to_regclass('public.canva_designs') is null);
select pg_temp.t('rollback kept enquiries data', (select count(*) from public.enquiries where customer_name='existing')=1);
select pg_temp.t('rollback removed enquiries.user_id', not exists (select 1 from information_schema.columns where table_name='enquiries' and column_name='user_id'));
\i ../20261214_003_services_canva.sql
select pg_temp.t('migration re-applies after rollback', to_regclass('public.services') is not null);
