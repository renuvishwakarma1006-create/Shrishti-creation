create role anon nologin; create role authenticated nologin;
create schema auth;
create table auth.users(id uuid primary key);
create table public.admin_profiles(id uuid primary key references auth.users(id));
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.sub', true),'')::uuid $$;
create function auth.role() returns text language sql stable as $$ select nullif(current_setting('request.jwt.role', true),'') $$;
create function public.is_studio_user() returns boolean language sql stable security definer set search_path='' as $$ select exists (select 1 from public.admin_profiles a where a.id = auth.uid()) $$;
create function public.touch_updated_at() returns trigger language plpgsql as $$ begin new.updated_at=now(); return new; end $$;
insert into auth.users values ('00000000-0000-0000-0000-00000000000a'),('00000000-0000-0000-0000-00000000000b'),('00000000-0000-0000-0000-0000000000ad');
insert into public.admin_profiles values ('00000000-0000-0000-0000-0000000000ad');
grant usage on schema public, auth to anon, authenticated;
alter default privileges in schema public grant all on tables to anon, authenticated;
grant select on public.admin_profiles to authenticated;
grant execute on function public.is_studio_user() to anon, authenticated;
\i ../20261215_005_reviews_templates.sql
create or replace function pg_temp.t(name text, ok boolean) returns void language plpgsql as $$ begin raise notice '% %', case when ok then 'PASS' else 'FAIL' end, name; end $$;
\set A '00000000-0000-0000-0000-00000000000a'
\set B '00000000-0000-0000-0000-00000000000b'
\set AD '00000000-0000-0000-0000-0000000000ad'
-- customer A files a review and tries to publish it straight away
set role authenticated; select set_config('request.jwt.sub', :'A', false);
insert into public.reviews(user_id,target_type,target_id,rating,body,display_name,status) values (:'A','service','visiting-cards',5,'Great','Asha','approved');
select pg_temp.t('customer insert is forced to pending', (select status from public.reviews where user_id=:'A')='pending');
do $$ begin insert into public.reviews(user_id,target_type,target_id,rating) values ('00000000-0000-0000-0000-00000000000b','service','x',5); raise notice 'FAIL spoofed user_id accepted'; exception when insufficient_privilege then raise notice 'PASS cannot file a review as someone else'; end $$;
do $$ begin insert into public.reviews(user_id,target_type,target_id,rating) values ('00000000-0000-0000-0000-00000000000a','service','y',9); raise notice 'FAIL rating 9 accepted'; exception when check_violation then raise notice 'PASS rating outside 1 to 5 rejected'; end $$;
do $$ begin insert into public.reviews(user_id,target_type,target_id,rating) values ('00000000-0000-0000-0000-00000000000a','service','visiting-cards',4); raise notice 'FAIL duplicate review accepted'; exception when unique_violation then raise notice 'PASS one review per customer per item'; end $$;
update public.reviews set status='approved' where user_id=:'A';
select pg_temp.t('customer cannot approve own review', (select status from public.reviews where user_id=:'A')='pending');
select pg_temp.t('customer sees own pending review', (select count(*) from public.reviews)=1);
-- anonymous visitors see nothing until approval
reset role; set role anon; select set_config('request.jwt.sub','',false);
select pg_temp.t('anon sees no pending review', (select count(*) from public.reviews)=0);
select pg_temp.t('summary empty before approval', (select count(*) from public.review_summary)=0);
do $$ begin insert into public.reviews(user_id,target_type,rating) values ('00000000-0000-0000-0000-00000000000a','studio',5); raise notice 'FAIL anon insert'; exception when insufficient_privilege then raise notice 'PASS anon cannot write reviews'; end $$;
-- studio approves
reset role; set role authenticated; select set_config('request.jwt.sub', :'AD', false);
update public.reviews set status='approved' where user_id=:'A';
select pg_temp.t('studio can approve', (select status from public.reviews where user_id=:'A')='approved');
reset role; set role anon; select set_config('request.jwt.sub','',false);
select pg_temp.t('anon sees approved review', (select count(*) from public.reviews)=1);
select pg_temp.t('summary counts approved review', (select review_count from public.review_summary where target_id='visiting-cards')=1 and (select average_rating from public.review_summary where target_id='visiting-cards')=5);
-- customer edit goes back to moderation; customer B cannot touch A's review
reset role; set role authenticated; select set_config('request.jwt.sub', :'A', false);
update public.reviews set body='Edited' where user_id=:'A';
select pg_temp.t('edited review returns to pending', (select status from public.reviews where user_id=:'A')='pending');
select set_config('request.jwt.sub', :'B', false);
update public.reviews set body='hack';
select pg_temp.t('customer B cannot edit A', (select count(*) from public.reviews)=0);
delete from public.reviews;
reset role;
select pg_temp.t('customer B delete removed nothing', (select count(*) from public.reviews)=1);
-- templates
insert into public.design_templates(id,title,category_id,business_id,canva_url) values ('t1','Menu card','business-printing','restaurant','https://www.canva.com/design/x'),('t2','Hidden','business-printing','restaurant','');
update public.design_templates set status='inactive' where id='t2';
do $$ begin insert into public.design_templates(id,title,canva_url) values ('t3','bad','javascript:alert(1)'); raise notice 'FAIL non-https template link accepted'; exception when check_violation then raise notice 'PASS template link must be https'; end $$;
set role anon;
select pg_temp.t('anon sees only active templates', (select count(*) from public.design_templates)=1);
do $$ begin insert into public.design_templates(id,title) values ('t4','x'); raise notice 'FAIL anon wrote template'; exception when insufficient_privilege then raise notice 'PASS anon cannot write templates'; end $$;
reset role; set role authenticated; select set_config('request.jwt.sub', :'A', false);
update public.design_templates set title='hack';
select pg_temp.t('customer cannot edit templates', (select count(*) from public.design_templates where title='hack')=0);
select set_config('request.jwt.sub', :'AD', false);
update public.design_templates set title='Menu card v2' where id='t1';
select pg_temp.t('studio can edit templates', (select title from public.design_templates where id='t1')='Menu card v2');
reset role;
-- rollback
\i ../20261215_005_reviews_templates_rollback.sql
select pg_temp.t('rollback removes new objects', to_regclass('public.reviews') is null and to_regclass('public.design_templates') is null and to_regclass('public.review_summary') is null and to_regprocedure('public.reviews_guard()') is null);
select pg_temp.t('rollback keeps shared users', (select count(*) from auth.users)=3);
