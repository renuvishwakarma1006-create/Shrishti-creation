-- Scratch-Postgres test for migration 003. Stubs stand in for the live Supabase pieces migration 003 depends on.
create role anon nologin; create role authenticated nologin;
create schema auth;
create table auth.users(id uuid primary key);
create table public.admin_profiles(id uuid primary key references auth.users(id));
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.sub', true),'')::uuid $$;
create function public.is_studio_user() returns boolean language sql stable security definer set search_path='' as $$ select exists (select 1 from public.admin_profiles a where a.id = auth.uid()) $$;
create function public.touch_updated_at() returns trigger language plpgsql as $$ begin new.updated_at=now(); return new; end $$;
create table public.enquiries(id uuid primary key default gen_random_uuid(), customer_name text default '');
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
create schema storage;
create table storage.buckets(id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
create table storage.objects(id uuid primary key default gen_random_uuid(), bucket_id text, name text);
alter table storage.objects enable row level security;
create function storage.foldername(name text) returns text[] language sql immutable as $$ select (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'),1)-1] $$;
grant usage on schema storage to authenticated; grant select, insert, delete on storage.objects to authenticated;
\i ../20261214_003_services_canva.sql
\i ../20261214_004_quotations_notifications_payments.sql
create or replace function pg_temp.t(name text, ok boolean) returns void language plpgsql as $$ begin raise notice '% %', case when ok then 'PASS' else 'FAIL' end, name; end $$;
\set A '00000000-0000-0000-0000-00000000000a'
insert into public.orders(id,user_id,service_title,customer_name) values ('11111111-1111-1111-1111-11111111111a','00000000-0000-0000-0000-00000000000a','A order','Asha'),('11111111-1111-1111-1111-11111111111b','00000000-0000-0000-0000-00000000000b','B order','Bala');
select pg_temp.t('order insert logged in status history', (select count(*) from public.order_status_history)=2);
select pg_temp.t('default order status is enquiry_received', (select status from public.orders where id='11111111-1111-1111-1111-11111111111a')='enquiry_received');
do $$ begin update public.orders set status='shipped'; raise notice 'FAIL bad status accepted'; exception when check_violation then raise notice 'PASS unknown order status rejected'; end $$;
update public.orders set status='awaiting_quotation' where id='11111111-1111-1111-1111-11111111111a';
select pg_temp.t('status change logged', (select count(*) from public.order_status_history where order_id='11111111-1111-1111-1111-11111111111a')=2);
select pg_temp.t('no outbox row while template disabled', (select count(*) from public.notification_outbox)=0);
update public.notification_templates set enabled=true where key='order_status_changed';
update public.orders set status='awaiting_confirmation' where id='11111111-1111-1111-1111-11111111111a';
select pg_temp.t('outbox row queued (pending, not sent) once template enabled', (select count(*) from public.notification_outbox where status='pending' and sent_at is null)=1);
insert into public.quotations(id,order_id,user_id,customer_name,service_title,base_amount,rush_charge,extra_design_charge,status) values
 ('22222222-2222-2222-2222-22222222222a','11111111-1111-1111-1111-11111111111a','00000000-0000-0000-0000-00000000000a','Asha','A order',1000,200,150,'sent'),
 ('22222222-2222-2222-2222-22222222222b','11111111-1111-1111-1111-11111111111b','00000000-0000-0000-0000-00000000000b','Bala','B order',500,0,0,'sent'),
 ('22222222-2222-2222-2222-22222222222c',null,'00000000-0000-0000-0000-00000000000a','Asha','draft one',900,0,0,'draft');
select pg_temp.t('quotation total is computed', (select total_amount from public.quotations where id='22222222-2222-2222-2222-22222222222a')=1350);
insert into public.payments(order_id,provider_order_id,amount_paise) values ('11111111-1111-1111-1111-11111111111a','order_X',135000);
insert into public.payment_events(event_id,event_type) values ('evt1','payment.captured');
insert into public.integration_logs(source,message) values ('canva','test error');
insert into public.order_items(order_id,title) values ('11111111-1111-1111-1111-11111111111a','Card'),('11111111-1111-1111-1111-11111111111b','Other');

set role anon;
do $$ begin perform 1 from public.quotations; raise notice 'FAIL anon reads quotations'; exception when insufficient_privilege then raise notice 'PASS anon blocked from quotations'; end $$;
do $$ begin perform 1 from public.payment_events; raise notice 'FAIL anon reads payment events'; exception when insufficient_privilege then raise notice 'PASS anon blocked from payment_events'; end $$;
reset role;

set role authenticated; set request.jwt.sub = '00000000-0000-0000-0000-00000000000a';
select pg_temp.t('customer A sees own non-draft quotation only', (select count(*) from public.quotations)=1);
select pg_temp.t('customer A sees own order items only', (select count(*) from public.order_items)=1);
select pg_temp.t('customer A sees own status history only', (select count(*) from public.order_status_history)=3);
select pg_temp.t('customer A sees own payment', (select count(*) from public.payments)=1);
do $$ begin perform 1 from public.payment_events; raise notice 'FAIL customer reads payment_events'; exception when insufficient_privilege then raise notice 'PASS customer blocked from payment_events'; end $$;
select pg_temp.t('customer cannot read notification outbox', (select count(*) from public.notification_outbox)=0);
select pg_temp.t('customer cannot read integration logs', (select count(*) from public.integration_logs)=0);
select pg_temp.t('customer cannot read templates', (select count(*) from public.notification_templates)=0);
do $$ declare n int; begin update public.quotations set status='approved', base_amount=1; get diagnostics n=row_count; raise notice '% customer cannot edit quotations directly (rows: %)', case when n=0 then 'PASS' else 'FAIL' end, n; exception when others then raise notice 'PASS customer cannot edit quotations directly'; end $$;
do $$ begin insert into public.payments(order_id,provider_order_id,amount_paise,status) values ('11111111-1111-1111-1111-11111111111a','order_FAKE',100,'paid'); raise notice 'FAIL customer created a paid payment'; exception when others then raise notice 'PASS customer cannot create payments (never trusts client paid status)'; end $$;
do $$ begin perform public.respond_to_quotation('22222222-2222-2222-2222-22222222222b', true); raise notice 'FAIL customer approved another customers quotation'; exception when others then raise notice 'PASS cannot approve another customers quotation'; end $$;
do $$ begin perform public.respond_to_quotation('22222222-2222-2222-2222-22222222222c', true); raise notice 'FAIL approved a draft'; exception when others then raise notice 'PASS cannot approve a draft quotation'; end $$;
select pg_temp.t('customer approves own quotation', public.respond_to_quotation('22222222-2222-2222-2222-22222222222a', true)='approved');
do $$ begin perform public.respond_to_quotation('22222222-2222-2222-2222-22222222222a', true); raise notice 'FAIL approved twice'; exception when others then raise notice 'PASS quotation cannot be answered twice'; end $$;
insert into public.customer_files(user_id,path,name,mime_type,size_bytes) values ('00000000-0000-0000-0000-00000000000a','00000000-0000-0000-0000-00000000000a/f1.png','f1.png','image/png',1000);
do $$ begin insert into public.customer_files(user_id,path,name,mime_type,size_bytes) values ('00000000-0000-0000-0000-00000000000b','x/y.png','y.png','image/png',1000); raise notice 'FAIL file for another user'; exception when others then raise notice 'PASS cannot register a file for another user'; end $$;
do $$ begin insert into public.customer_files(user_id,path,name,mime_type,size_bytes) values ('00000000-0000-0000-0000-00000000000a','a/big.png','big.png','image/png',99999999); raise notice 'FAIL oversize file'; exception when check_violation then raise notice 'PASS oversize file rejected'; end $$;
do $$ begin insert into public.customer_files(user_id,path,name,mime_type,size_bytes) values ('00000000-0000-0000-0000-00000000000a','a/x.exe','x.exe','application/x-msdownload',10); raise notice 'FAIL exe accepted'; exception when check_violation then raise notice 'PASS disallowed file type rejected'; end $$;
insert into storage.objects(bucket_id,name) values ('customer-uploads','00000000-0000-0000-0000-00000000000a/f1.png');
do $$ begin insert into storage.objects(bucket_id,name) values ('customer-uploads','00000000-0000-0000-0000-00000000000b/evil.png'); raise notice 'FAIL wrote into another folder'; exception when others then raise notice 'PASS storage write limited to own folder'; end $$;
reset role;
select pg_temp.t('approval confirmed the order and set the amount', (select status='confirmed' and amount=1350 from public.orders where id='11111111-1111-1111-1111-11111111111a'));
select pg_temp.t('customer-uploads bucket is private with limits', (select not public and file_size_limit=15728640 from storage.buckets where id='customer-uploads'));

set role authenticated; set request.jwt.sub = '00000000-0000-0000-0000-00000000000b';
select pg_temp.t('customer B cannot see storage objects of A', (select count(*) from storage.objects)=0);
reset role;

set role authenticated; set request.jwt.sub = '00000000-0000-0000-0000-0000000000ad';
select pg_temp.t('studio sees all quotations incl. drafts', (select count(*) from public.quotations)=3);
select pg_temp.t('studio reads outbox and logs and templates', (select count(*) from public.notification_outbox)>=1 and (select count(*) from public.integration_logs)=1 and (select count(*) from public.notification_templates)=6);
do $$ begin update public.quotations set notes='reviewed' where id='22222222-2222-2222-2222-22222222222c'; raise notice 'PASS studio can edit quotations'; exception when others then raise notice 'FAIL studio edit'; end $$;
reset role;

\i ../20261214_004_quotations_notifications_payments_rollback.sql
select pg_temp.t('rollback removed 004 tables', to_regclass('public.quotations') is null and to_regclass('public.payments') is null and to_regclass('public.customer_files') is null);
select pg_temp.t('rollback kept orders and 003 data', (select count(*) from public.orders)=2 and to_regclass('public.services') is not null);
select pg_temp.t('rollback removed status trigger', not exists (select 1 from pg_trigger where tgname='orders_status_log'));
\i ../20261214_004_quotations_notifications_payments.sql
select pg_temp.t('migration 004 re-applies after rollback', to_regclass('public.quotations') is not null);
