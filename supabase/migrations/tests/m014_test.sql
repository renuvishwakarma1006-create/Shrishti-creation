-- Scratch-database test for migration 014 (owner-only pricing, publishing workflow, picture versions).
\set ON_ERROR_STOP off
create extension if not exists pgcrypto;
create role anon nologin; create role authenticated nologin; create role service_role nologin;
create schema auth;
create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.sub', true),'')::uuid $$;
create function auth.role() returns text language sql stable as $$ select nullif(current_setting('request.jwt.role', true),'') $$;
grant usage on schema auth, public to anon, authenticated, service_role;
create table public.admin_profiles(id uuid primary key references auth.users(id), role text not null default 'designer');
create function public.is_studio_user() returns boolean language sql stable security definer set search_path='public' as $$ select exists (select 1 from public.admin_profiles where id = auth.uid()) $$;
grant execute on function public.is_studio_user() to anon, authenticated;
insert into auth.users values ('00000000-0000-0000-0000-0000000000ad'),('00000000-0000-0000-0000-0000000000de'),('00000000-0000-0000-0000-00000000000c');
insert into public.admin_profiles values ('00000000-0000-0000-0000-0000000000ad','owner'),('00000000-0000-0000-0000-0000000000de','designer');
create table public.service_categories(id text primary key);
insert into public.service_categories values ('flex'),('cards');
create table public.services(id text primary key, category_id text references public.service_categories(id), title text, description text default '', image text default '',
  price_from numeric, price_note text default '', price_is_fixed boolean default false, status text default 'active', delivery_note text default '', sort_order int default 0, updated_at timestamptz default now());
alter table public.services enable row level security;
create policy services_read on public.services for select to anon, authenticated using (status = 'active' or public.is_studio_user());
create policy services_write on public.services for all to authenticated using (public.is_studio_user()) with check (public.is_studio_user());
grant select on public.services to anon, authenticated; grant insert, update, delete on public.services to authenticated;
insert into public.services(id, category_id, title, price_from, price_is_fixed, status) values
  ('banner','flex','Shop banners',10,false,'active'), ('card','cards','Visiting cards',null,false,'active'), ('old','cards','Old',300,true,'inactive');
\i ../20261224_014_product_manager.sql

create function pg_temp.ok(name text, cond boolean) returns void language plpgsql as $$ begin raise notice '% %', case when cond then 'PASS' else 'FAIL' end, name; end $$;
create function pg_temp.fails(name text, sql text) returns void language plpgsql as $$ begin execute sql; raise notice 'FAIL % (was allowed)', name; exception when others then raise notice 'PASS % (refused: %)', name, sqlerrm; end $$;
create function pg_temp.works(name text, sql text) returns void language plpgsql as $$ begin execute sql; raise notice 'PASS %', name; exception when others then raise notice 'FAIL % (%)', name, sqlerrm; end $$;

select pg_temp.ok('existing active row stays published and visible', (select workflow_status = 'published' and status = 'active' from services where id = 'banner'));
select pg_temp.ok('existing inactive row becomes unpublished', (select workflow_status = 'unpublished' and status = 'inactive' from services where id = 'old'));
select pg_temp.ok('price type backfilled: from / contact / fixed', (select string_agg(price_mode, ',' order by id) = 'from,contact,fixed' from services));

-- designer (studio user, not owner)
set role authenticated; select set_config('request.jwt.sub','00000000-0000-0000-0000-0000000000de',false); select set_config('request.jwt.role','authenticated',false);
select pg_temp.works('designer can add a draft product without a price', $$insert into services(id, category_id, title, workflow_status) values ('d1','cards','Draft one','draft')$$);
select pg_temp.ok('a new draft is hidden from the public site (inactive)', (select status = 'inactive' and price_mode = 'contact' from services where id = 'd1'));
select pg_temp.fails('designer cannot add a product with a price', $$insert into services(id, category_id, title, workflow_status, price_from) values ('d2','cards','Priced','draft', 50)$$);
select pg_temp.fails('designer cannot change a price', $$update services set price_from = 1 where id = 'banner'$$);
select pg_temp.fails('designer cannot switch price type', $$update services set price_mode = 'contact' where id = 'banner'$$);
select pg_temp.fails('designer cannot set a discount', $$update services set discount_percent = 10 where id = 'banner'$$);
select pg_temp.fails('designer cannot approve', $$update services set workflow_status = 'approved' where id = 'd1'$$);
select pg_temp.fails('designer cannot publish', $$update services set workflow_status = 'published' where id = 'd1'$$);
select pg_temp.fails('designer cannot publish through the old active switch', $$update services set status = 'active' where id = 'd1'$$);
select pg_temp.works('designer can move a draft to pending approval and edit text', $$update services set workflow_status = 'pending_approval', title = 'Draft one edited', tags = '{wedding}' where id = 'd1'$$);
reset role;

-- customer (anon)
set role anon; select set_config('request.jwt.sub','',false); select set_config('request.jwt.role','anon',false);
select pg_temp.ok('the public sees published products only', (select count(id) = 2 from services));
select pg_temp.fails('the public cannot change anything', $$update services set price_from = 1 where id = 'banner'$$);
reset role;
select pg_temp.ok('public update changed nothing', (select price_from = 10 from services where id = 'banner'));

-- owner
set role authenticated; select set_config('request.jwt.sub','00000000-0000-0000-0000-0000000000ad',false); select set_config('request.jwt.role','authenticated',false);
select pg_temp.works('owner can approve', $$update services set workflow_status = 'approved' where id = 'd1'$$);
select pg_temp.ok('approval records who and when', (select approved_by = '00000000-0000-0000-0000-0000000000ad' and approved_at is not null and status = 'inactive' from services where id = 'd1'));
select pg_temp.works('owner can set a fixed price', $$update services set price_from = 499, price_mode = 'fixed' where id = 'd1'$$);
select pg_temp.ok('fixed price stored, old fixed flag follows', (select price_from = 499 and price_is_fixed and price_mode = 'fixed' from services where id = 'd1'));
select pg_temp.works('owner can publish', $$update services set workflow_status = 'published' where id = 'd1'$$);
select pg_temp.ok('published product is active on the public site', (select status = 'active' and published_at is not null from services where id = 'd1'));
select pg_temp.works('owner can choose contact for price', $$update services set price_mode = 'contact' where id = 'd1'$$);
select pg_temp.ok('contact for price removes the price', (select price_from is null and not price_is_fixed from services where id = 'd1'));
select pg_temp.works('old Admin screen: owner sets price + fixed flag only', $$update services set price_from = 250, price_is_fixed = false where id = 'd1'$$);
select pg_temp.ok('old screen price becomes starting-from', (select price_mode = 'from' and price_from = 250 from services where id = 'd1'));
select pg_temp.works('old Admin screen: owner turns a product off', $$update services set status = 'inactive' where id = 'd1'$$);
select pg_temp.ok('turning off = unpublished', (select workflow_status = 'unpublished' and status = 'inactive' from services where id = 'd1'));
select pg_temp.works('old Admin screen: owner adds an inactive product', $$insert into services(id, category_id, title, status) values ('o2','cards','Hidden','inactive')$$);
select pg_temp.ok('inserted inactive stays hidden', (select workflow_status = 'unpublished' and status = 'inactive' from services where id = 'o2'));
select pg_temp.fails('discount above 90 percent is refused', $$update services set discount_percent = 95 where id = 'd1'$$);
select pg_temp.works('owner can archive', $$update services set workflow_status = 'archived' where id = 'd1'$$);
reset role;

-- pictures
set role authenticated; select set_config('request.jwt.sub','00000000-0000-0000-0000-0000000000de',false);
select pg_temp.works('designer can record an original picture', $$insert into product_images(service_id, storage_bucket, storage_path, sha256, mime_type, size_bytes) values ('d1','product-originals','o/a.jpg', repeat('a',64), 'image/jpeg', 1000)$$);
select pg_temp.fails('the same picture twice is refused (duplicate fingerprint)', $$insert into product_images(service_id, storage_bucket, storage_path, sha256, mime_type, size_bytes) values ('d1','product-originals','o/b.jpg', repeat('a',64), 'image/jpeg', 1000)$$);
select pg_temp.works('an edited version of it is a new row', $$insert into product_images(service_id, kind, version, storage_bucket, storage_path, sha256, mime_type, size_bytes) values ('d1','edited',2,'product-originals','e/a2.jpg', repeat('b',64), 'image/jpeg', 900)$$);
select pg_temp.fails('an original cannot be overwritten', $$update product_images set storage_path = 'o/x.jpg' where storage_path = 'o/a.jpg'$$);
select pg_temp.works('rights confirmation can be ticked', $$update product_images set rights_confirmed = true where storage_path = 'o/a.jpg'$$);
delete from product_images where storage_path = 'o/a.jpg';
select pg_temp.ok('designer cannot delete pictures', (select count(id) = 2 from product_images));
select pg_temp.works('upload log row', $$insert into product_uploads(batch_id, file_name, status) values (gen_random_uuid(), 'x.jpg', 'failed')$$);
reset role;
set role anon; select set_config('request.jwt.sub','',false);
select pg_temp.fails('the public cannot read the picture table', $$select 1 from product_images$$);
reset role;
set role authenticated; select set_config('request.jwt.sub','00000000-0000-0000-0000-0000000000ad',false);
delete from product_images where kind = 'edited';
select pg_temp.ok('owner can delete a picture row', (select count(id) = 1 from product_images));
reset role;
\i ../20261224_014_product_manager_rollback.sql
select pg_temp.ok('rollback removed the new columns and kept every product and price', (select count(id) = 5 from services) and not exists (select 1 from information_schema.columns where table_name = 'services' and column_name = 'workflow_status') and (select price_from = 10 from services where id = 'banner'));
