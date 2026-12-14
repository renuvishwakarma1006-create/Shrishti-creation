-- Scratch-database test for migration 006. Stand-in tables copy the live permission state found in the audit.
create role anon nologin; create role authenticated nologin;
create schema auth;
create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.sub', true),'')::uuid $$;
create table public.admin_profiles(id uuid primary key references auth.users(id));
create function public.is_studio_user() returns boolean language sql stable security definer set search_path='public' as $$ select exists (select 1 from public.admin_profiles where id = auth.uid()) $$;
create function public.touch_updated_at() returns trigger language plpgsql set search_path='' as $$ begin new.updated_at=now(); return new; end $$;
create function public.enquiries_guard_user_id() returns trigger language plpgsql set search_path='' as $$ begin new.user_id = auth.uid(); return new; end $$;
create function public.reviews_guard() returns trigger language plpgsql set search_path='' as $$ begin new.status='pending'; return new; end $$;
insert into auth.users values ('00000000-0000-0000-0000-00000000000a'),('00000000-0000-0000-0000-00000000000b'),('00000000-0000-0000-0000-0000000000ad');
insert into public.admin_profiles values ('00000000-0000-0000-0000-0000000000ad');
grant usage on schema public, auth to anon, authenticated;
-- live default: new tables only get truncate, references, trigger
alter default privileges in schema public grant truncate, references, trigger on tables to anon, authenticated;
create table public.service_categories(id text primary key, status text default 'active');
create table public.services(id text primary key, status text default 'active', price numeric);
create table public.design_templates(id text primary key, status text default 'active');
create table public.orders(id int generated always as identity primary key, user_id uuid);
create table public.order_items(id int generated always as identity primary key, order_id int);
create table public.quotations(id int generated always as identity primary key, user_id uuid);
create table public.notification_templates(id int generated always as identity primary key);
create table public.order_status_history(id int generated always as identity primary key, order_id int);
create table public.payments(id int generated always as identity primary key, order_id int);
create table public.notification_outbox(id int generated always as identity primary key);
create table public.integration_logs(id int generated always as identity primary key);
create table public.customer_files(id int generated always as identity primary key, user_id uuid);
create table public.canva_designs(id int generated always as identity primary key, user_id uuid);
create table public.reviews(id int generated always as identity primary key, user_id uuid, status text default 'pending', updated_at timestamptz);
create table public.enquiries(id int generated always as identity primary key, user_id uuid, note text, updated_at timestamptz);
create table public.products(id int generated always as identity primary key, status text default 'active');
create table public.payment_events(id int generated always as identity primary key);
create table public.categories(id int generated always as identity primary key);
create table public.portfolio_items(id int generated always as identity primary key);
create table public.product_print_options(id int generated always as identity primary key);
create table public.templates(id int generated always as identity primary key);
create table public.website_settings(id int generated always as identity primary key);
create table public.design_assets(id int generated always as identity primary key);
create table public.design_projects(id int generated always as identity primary key);
create view public.review_summary with (security_invoker=true) as select status, count(id) as n from public.reviews group by status;
create function public.save_design_project(p_id uuid, p_token text, p_customer_name text, p_product_id text, p_template_id text, p_document jsonb, p_print_selection jsonb, p_notes text, p_status text) returns int language sql security definer set search_path='' as $$ select 1 $$;
revoke all on function public.save_design_project(uuid, text, text, text, text, jsonb, jsonb, text, text) from public;
grant execute on function public.save_design_project(uuid, text, text, text, text, jsonb, jsonb, text, text) to anon, authenticated;
create trigger t_guard before insert on public.reviews for each row execute function public.reviews_guard();
create trigger t_enq before insert on public.enquiries for each row execute function public.enquiries_guard_user_id();
-- live grants that exist today
grant select, insert on public.enquiries to anon;
grant select, insert, update, delete on public.enquiries to authenticated;
grant select on public.products to anon, authenticated;
grant select on public.reviews to anon;
grant select on public.admin_profiles to authenticated;
revoke truncate, references, trigger on public.payment_events from anon, authenticated;
grant execute on function public.is_studio_user() to anon, authenticated;
-- make the stand-in state equal to the live audit result (anon and authenticated truncate, references, trigger)
revoke truncate, references, trigger on all tables in schema public from anon, authenticated;
grant truncate, references, trigger on public.admin_profiles, public.categories, public.enquiries, public.portfolio_items,
  public.product_print_options, public.products, public.review_summary, public.templates, public.website_settings to anon;
grant references, trigger on public.service_categories, public.services to anon;
grant truncate, references, trigger on public.admin_profiles, public.categories, public.design_assets, public.design_projects,
  public.enquiries, public.portfolio_items, public.product_print_options, public.products, public.review_summary,
  public.templates, public.website_settings, public.canva_designs, public.customer_files, public.design_templates,
  public.integration_logs, public.notification_outbox, public.notification_templates, public.order_items,
  public.order_status_history, public.orders, public.payments, public.quotations, public.service_categories,
  public.services to authenticated;
-- live row rules (same logic as production)
alter table public.service_categories enable row level security;
alter table public.services enable row level security;
alter table public.design_templates enable row level security;
alter table public.orders enable row level security;
alter table public.reviews enable row level security;
alter table public.enquiries enable row level security;
alter table public.products enable row level security;
create policy sc_read on public.service_categories for select to anon, authenticated using (status='active' or public.is_studio_user());
create policy sc_write on public.service_categories for all to authenticated using (public.is_studio_user()) with check (public.is_studio_user());
create policy s_read on public.services for select to anon, authenticated using (status='active' or public.is_studio_user());
create policy s_write on public.services for all to authenticated using (public.is_studio_user()) with check (public.is_studio_user());
create policy dt_write on public.design_templates for all to authenticated using (public.is_studio_user()) with check (public.is_studio_user());
create policy dt_read on public.design_templates for select to anon, authenticated using (status='active' or public.is_studio_user());
create policy o_read on public.orders for select to authenticated using (user_id=auth.uid() or public.is_studio_user());
create policy o_write on public.orders for all to authenticated using (public.is_studio_user()) with check (public.is_studio_user());
create policy r_read on public.reviews for select to anon, authenticated using (status='approved' or user_id=auth.uid() or public.is_studio_user());
create policy r_ins on public.reviews for insert to authenticated with check (user_id=auth.uid());
create policy e_ins on public.enquiries for insert to public with check (true);
create policy e_read on public.enquiries for select to public using (public.is_studio_user());
create policy e_own on public.enquiries for select to authenticated using (user_id=auth.uid());
create policy p_read on public.products for select to public using (status='active');
insert into public.services values ('visiting-cards','active',null),('hidden-one','inactive',null);
insert into public.service_categories values ('print','active');
insert into public.design_templates values ('t1','active'),('t2','inactive');
insert into public.orders(user_id) values ('00000000-0000-0000-0000-00000000000a'),('00000000-0000-0000-0000-00000000000b');
insert into public.products values (default,'active');

create or replace function pg_temp.t(name text, ok boolean) returns void language plpgsql as $$ begin raise notice '% %', case when ok then 'PASS' else 'FAIL' end, name; end $$;
-- snapshot of every table and function permission before the migration
create table public.zz_before as
select c.relname::text as obj, r.rolname::text as role, p.priv, has_table_privilege(r.oid, c.oid, p.priv) as ok
from pg_class c join pg_namespace n on n.oid=c.relnamespace, pg_roles r, (values ('select'),('insert'),('update'),('delete'),('truncate'),('references'),('trigger')) p(priv)
where n.nspname='public' and c.relkind='r' and c.relname<>'zz_before' and r.rolname in ('anon','authenticated')
union all
select f.proname::text, r.rolname::text, 'execute', has_function_privilege(r.oid, f.oid, 'execute')
from pg_proc f join pg_namespace n on n.oid=f.pronamespace, pg_roles r
where n.nspname='public' and r.rolname in ('anon','authenticated');
\set A '00000000-0000-0000-0000-00000000000a'
\set B '00000000-0000-0000-0000-00000000000b'
\set AD '00000000-0000-0000-0000-0000000000ad'
-- BEFORE: reproduce the live problem
set role authenticated; select set_config('request.jwt.sub', :'A', false);
do $$ begin perform 1 from public.services; raise notice 'FAIL before: signed-in could already read services'; exception when insufficient_privilege then raise notice 'PASS before: signed-in is denied services (the live problem)'; end $$;
reset role;

\i ../20261216_006_security_hardening.sql

-- AFTER: visitors
set role anon; select set_config('request.jwt.sub','',false);
select pg_temp.t('anon sees active services only', (select count(id) from public.services)=1);
select pg_temp.t('anon sees active categories', (select count(id) from public.service_categories)=1);
select pg_temp.t('anon sees active templates only', (select count(id) from public.design_templates)=1);
select pg_temp.t('anon still sees products', (select count(id) from public.products)=1);
do $$ begin insert into public.services values ('x','active',1); raise notice 'FAIL anon wrote services'; exception when insufficient_privilege then raise notice 'PASS anon cannot write services'; end $$;
do $$ begin insert into public.enquiries(note) values ('spam'); raise notice 'FAIL anon inserted enquiry directly'; exception when insufficient_privilege then raise notice 'PASS anon cannot insert enquiries directly'; end $$;
do $$ begin perform 1 from public.enquiries; raise notice 'FAIL anon can read enquiries table'; exception when insufficient_privilege then raise notice 'PASS anon cannot read enquiries'; end $$;
do $$ begin perform 1 from public.orders; raise notice 'FAIL anon read orders'; exception when insufficient_privilege then raise notice 'PASS anon cannot read orders'; end $$;
do $$ begin truncate public.products; raise notice 'FAIL anon truncate'; exception when insufficient_privilege then raise notice 'PASS anon cannot truncate'; end $$;
select pg_temp.t('anon cannot run save_design_project (D)', not has_function_privilege('anon','public.save_design_project(uuid,text,text,text,text,jsonb,jsonb,text,text)','execute'));
select pg_temp.t('is_studio_user still callable by anon (policies need it)', has_function_privilege('anon','public.is_studio_user()','execute'));
reset role;
-- AFTER: customers
set role authenticated; select set_config('request.jwt.sub', :'A', false);
select pg_temp.t('customer sees services', (select count(id) from public.services)=1);
select pg_temp.t('customer sees only own order', (select count(id) from public.orders)=1);
insert into public.reviews(user_id) values (:'A');
select pg_temp.t('review insert works and trigger still fires', (select status from public.reviews where user_id=:'A')='pending');
do $$ begin insert into public.enquiries(note) values ('direct signed-in insert'); raise notice 'FAIL signed-in direct enquiry insert allowed'; exception when insufficient_privilege then raise notice 'PASS signed-in cannot insert enquiries directly (C2)'; end $$;
select pg_temp.t('signed-in user can still read enquiries table (own rows)', (select count(id) from public.enquiries)=0);
select pg_temp.t('signed-in can still run save_design_project', has_function_privilege('authenticated','public.save_design_project(uuid,text,text,text,text,jsonb,jsonb,text,text)','execute'));
update public.services set price=1;
select pg_temp.t('customer cannot change prices', (select count(id) from public.services where price is not null)=0);
do $$ begin truncate public.services; raise notice 'FAIL customer truncate'; exception when insufficient_privilege then raise notice 'PASS customer cannot truncate'; end $$;
do $$ begin perform 1 from public.payment_events; raise notice 'FAIL payment_events readable'; exception when insufficient_privilege then raise notice 'PASS payment_events stays service-key only'; end $$;
reset role;
-- AFTER: studio
set role authenticated; select set_config('request.jwt.sub', :'AD', false);
update public.services set price=99 where id='visiting-cards';
select pg_temp.t('studio can set a price', (select price from public.services where id='visiting-cards')=99);
select pg_temp.t('studio sees inactive services and all orders', (select count(id) from public.services)=2 and (select count(id) from public.orders)=2);
insert into public.design_templates values ('t9','active');
select pg_temp.t('studio can add templates', (select count(id) from public.design_templates)=3);
reset role;
-- rollback restores the exact permission state
\i ../20261216_006_security_hardening_rollback.sql
create table public.zz_after as
select c.relname::text as obj, r.rolname::text as role, p.priv, has_table_privilege(r.oid, c.oid, p.priv) as ok
from pg_class c join pg_namespace n on n.oid=c.relnamespace, pg_roles r, (values ('select'),('insert'),('update'),('delete'),('truncate'),('references'),('trigger')) p(priv)
where n.nspname='public' and c.relkind='r' and c.relname not in ('zz_before','zz_after') and r.rolname in ('anon','authenticated')
union all
select f.proname::text, r.rolname::text, 'execute', has_function_privilege(r.oid, f.oid, 'execute')
from pg_proc f join pg_namespace n on n.oid=f.pronamespace, pg_roles r
where n.nspname='public' and r.rolname in ('anon','authenticated');
select pg_temp.t('rollback restores every table and function permission', (select count(obj) from public.zz_before b join public.zz_after a using (obj, role, priv) where b.ok is distinct from a.ok)=0 and (select count(obj) from public.zz_before)=(select count(obj) from public.zz_after));
-- diagnostic
select 'DIFF ' || b.obj || ' ' || b.role || ' ' || b.priv || ' before=' || b.ok || ' after=' || a.ok as d from public.zz_before b join public.zz_after a using (obj, role, priv) where b.ok is distinct from a.ok;
