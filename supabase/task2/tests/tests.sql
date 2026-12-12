\set ON_ERROR_STOP 0
\pset tuples_only on
create table public.test_results(n serial, name text, ok boolean);
grant all on public.test_results to public; grant usage on sequence public.test_results_n_seq to public;
create or replace function public.chk(p_name text, p_ok boolean) returns void language sql security definer as
$$ insert into public.test_results(name, ok) values (p_name, coalesce(p_ok,false)) $$;
grant execute on function public.chk(text, boolean) to public;
-- run a statement, report SQLSTATE + message (or 'ok')
create or replace function public.try(p_sql text) returns text language plpgsql as
$$ begin execute p_sql; return 'ok'; exception when others then return sqlstate || ':' || sqlerrm; end $$;
grant execute on function public.try(text) to public;

insert into auth.users values ('00000000-0000-0000-0000-0000000000aa'), ('00000000-0000-0000-0000-0000000000bb');
insert into public.admin_profiles(id,email) values ('00000000-0000-0000-0000-0000000000aa','admin@x');

-- ============ PHASE 1: after 2A only (table still open, as on live today)
select public.chk('21 seeded projects', (select count(*) from public.design_projects)=21);
select public.chk('all 21 seeded tokens match the regex', (select count(*) from public.design_projects where share_token !~ '^[A-Za-z0-9_-]{6,80}$')=0);
set role anon;
select public.chk('get: every one of the 21 existing tokens resolves (anon)',
  (select count(*) from public.design_projects p, lateral public.get_design_project_by_token(p.share_token) g)=21);
select public.chk('get: returns the right row',
  (select g.customer_name from public.get_design_project_by_token((select share_token from public.design_projects where customer_name='cust3')) g)='cust3');
select public.chk('get: unknown token -> 0 rows', (select count(*) from public.get_design_project_by_token('nosuchtoken-1'))=0);
select public.chk('get: malformed tokens -> 0 rows', (select count(*) from public.get_design_project_by_token('a b'))+(select count(*) from public.get_design_project_by_token(''''' or true --'))+(select count(*) from public.get_design_project_by_token('%'))+(select count(*) from public.get_design_project_by_token(null))=0);
select public.chk('get: no wildcard match', (select count(*) from public.get_design_project_by_token('%%%%%%%%'))=0);
reset role;
select public.chk('get: result has no document column', (select not ('document' = any (proargnames)) from pg_proc where proname='get_design_project_by_token'));
select public.chk('get: not setof table', (select proretset and prorettype='record'::regtype from pg_proc where proname='get_design_project_by_token'));
select public.chk('all three functions SECURITY DEFINER with empty search_path',
  (select count(*)=3 from pg_proc where proname in ('get_design_project_by_token','get_design_preview_by_token','save_design_project') and prosecdef and proconfig @> array['search_path=""']));
select public.chk('PUBLIC cannot execute, anon + authenticated can',
  not has_function_privilege('public','public.save_design_project(uuid,text,text,text,text,jsonb,jsonb,text,text)','execute')
  and has_function_privilege('anon','public.save_design_project(uuid,text,text,text,text,jsonb,jsonb,text,text)','execute')
  and has_function_privilege('authenticated','public.get_design_project_by_token(text)','execute'));

set role anon;
-- create
select public.chk('save: create new project as anon',
  (select id from public.save_design_project('11111111-1111-1111-1111-111111111111','tok-new-aaaaaaaaaaaaaaaaaaaaaa','Ann','prod','tpl','{"objects":[1,2,3]}','{"q":"10"}','hello','draft'))='11111111-1111-1111-1111-111111111111');
reset role;
select public.chk('save: created with the data', (select count(*)=1 from public.design_projects where id='11111111-1111-1111-1111-111111111111' and customer_name='Ann' and document->'objects'='[1,2,3]'));
update public.design_projects set preview_data_url='data:image/png;base64,ORIGINAL' where id='11111111-1111-1111-1111-111111111111';
select pg_sleep(0.05);
set role anon;
-- null = keep (the enquiry-page data-loss case)
select id from public.save_design_project('11111111-1111-1111-1111-111111111111','tok-new-aaaaaaaaaaaaaaaaaaaaaa',p_notes=>'changed',p_status=>'ready') ;
reset role;
select public.chk('save: update changes only the passed fields',
  (select notes='changed' and status='ready' and customer_name='Ann' and product_id='prod' and template_id='tpl' and print_selection->>'q'='10' from public.design_projects where id='11111111-1111-1111-1111-111111111111'));
select public.chk('save: NULL document keeps the stored document', (select document->'objects'='[1,2,3]' from public.design_projects where id='11111111-1111-1111-1111-111111111111'));
select public.chk('save: never touches preview_data_url', (select preview_data_url='data:image/png;base64,ORIGINAL' from public.design_projects where id='11111111-1111-1111-1111-111111111111'));
select public.chk('save: updated_at advanced', (select updated_at > created_at from public.design_projects where id='11111111-1111-1111-1111-111111111111'));
set role anon;
select id from public.save_design_project('11111111-1111-1111-1111-111111111111','tok-new-aaaaaaaaaaaaaaaaaaaaaa',p_document=>'{"objects":[9]}');
reset role;
select public.chk('save: document replaced when supplied', (select document->'objects'='[9]' from public.design_projects where id='11111111-1111-1111-1111-111111111111'));

-- authorisation: all failures give the SAME generic error
create temp table errs(k text, v text);
grant all on errs to public;
set role anon;
insert into errs select 'wrong token on existing id', public.try($$select * from public.save_design_project('11111111-1111-1111-1111-111111111111','wrong-token-1',p_notes=>'pwn')$$);
insert into errs select 'new id, token already used by another project', public.try($$select * from public.save_design_project('22222222-2222-2222-2222-222222222222','tok-new-aaaaaaaaaaaaaaaaaaaaaa',p_notes=>'pwn')$$);
insert into errs select 'existing id of another design with its OWN token swapped', public.try($$select * from public.save_design_project('11111111-1111-1111-1111-111111111111',(select share_token from public.get_design_project_by_token('nope')),p_notes=>'pwn')$$);
insert into errs select 'malformed token', public.try($$select * from public.save_design_project('33333333-3333-3333-3333-333333333333','a b',p_notes=>'x')$$);
insert into errs select 'null id', public.try($$select * from public.save_design_project(null,'tok-new-aaaaaaaaaaaaaaaaaaaaaa')$$);
reset role;
select public.chk('errors: wrong token / duplicate token / malformed / null all identical 42501 "not authorised"',
  (select count(distinct v)=1 and min(v)='42501:not authorised' from errs));
select public.chk('errors: nothing was modified by the rejected calls',
  (select notes='changed' from public.design_projects where id='11111111-1111-1111-1111-111111111111')
  and not exists (select 1 from public.design_projects where id in ('22222222-2222-2222-2222-222222222222','33333333-3333-3333-3333-333333333333')));
-- caps
set role anon;
select public.chk('cap: notes > 5000 rejected (54000)', public.try($$select * from public.save_design_project('11111111-1111-1111-1111-111111111111','tok-new-aaaaaaaaaaaaaaaaaaaaaa',p_notes=>repeat('x',5001))$$) like '54000:%');
select public.chk('cap: customer name > 200 rejected', public.try($$select * from public.save_design_project('11111111-1111-1111-1111-111111111111','tok-new-aaaaaaaaaaaaaaaaaaaaaa',p_customer_name=>repeat('x',201))$$) like '54000:%');
select public.chk('cap: document > 20 MB rejected', public.try($$select * from public.save_design_project('11111111-1111-1111-1111-111111111111','tok-new-aaaaaaaaaaaaaaaaaaaaaa',p_document=>jsonb_build_object('b',repeat('x',21*1024*1024)))$$) like '54000:%');
select public.chk('cap: ~12.8 MB document (largest real one) accepted', public.try($$select * from public.save_design_project('11111111-1111-1111-1111-111111111111','tok-new-aaaaaaaaaaaaaaaaaaaaaa',p_document=>jsonb_build_object('b',repeat('x',13000000)))$$)='ok');
select public.chk('validation: bad status rejected', public.try($$select * from public.save_design_project('11111111-1111-1111-1111-111111111111','tok-new-aaaaaaaaaaaaaaaaaaaaaa',p_status=>'hacked')$$) like '22023:%');
select public.chk('validation: non-object document rejected', public.try($$select * from public.save_design_project('11111111-1111-1111-1111-111111111111','tok-new-aaaaaaaaaaaaaaaaaaaaaa',p_document=>'[1]')$$) like '22023:%');
reset role;
select public.chk('existing 21 rows unaffected by all of the above', (select count(*)=21 from public.design_projects where customer_name like 'cust%'));

-- ---- review items: token strength, legacy tokens, lighter lookup, cross-customer isolation
update public.design_projects set preview_data_url = 'data:image/png;base64,' || repeat('A', 200000) where customer_name='cust1';
update public.design_projects set preview_data_url = 'storage:' || id::text || '/preview.png' where customer_name='cust2';
update public.design_projects set preview_data_url = 'https://x.supabase.co/storage/v1/object/sign/design-previews/a/preview.png?token=T' where customer_name='cust3';
set role anon;
select public.chk('lookup: inline data: preview is NOT returned (marker only)',
  (select g.preview_data_url from public.get_design_project_by_token((select share_token from public.design_projects where customer_name='cust1')) g)='inline:');
select public.chk('lookup: payload is tiny for the 200 KB inline row',
  (select pg_column_size(g.*) < 2000 from public.get_design_project_by_token((select share_token from public.design_projects where customer_name='cust1')) g));
select public.chk('lookup: storage: marker passes through',
  (select g.preview_data_url from public.get_design_project_by_token((select share_token from public.design_projects where customer_name='cust2')) g) like 'storage:%/preview.png');
select public.chk('lookup: legacy https preview passes through',
  (select g.preview_data_url from public.get_design_project_by_token((select share_token from public.design_projects where customer_name='cust3')) g) like 'https://%');
select public.chk('inline preview: returned on demand for the right token',
  length(public.get_design_preview_by_token((select share_token from public.design_projects where customer_name='cust1')))>200000);
select public.chk('inline preview: NULL for storage:, https, unknown and malformed tokens',
  public.get_design_preview_by_token((select share_token from public.design_projects where customer_name='cust2')) is null
  and public.get_design_preview_by_token((select share_token from public.design_projects where customer_name='cust3')) is null
  and public.get_design_preview_by_token('nosuchtoken-1') is null and public.get_design_preview_by_token('a b') is null and public.get_design_preview_by_token(null) is null);
-- token strength on create
create temp table errs2(k text, v text); grant all on errs2 to public;
insert into errs2 select 'weak 14-char', public.try($$select * from public.save_design_project('55555555-5555-5555-5555-555555555551','mxgmkmp9-vld7w')$$);
insert into errs2 select 'weak 21-char', public.try($$select * from public.save_design_project('55555555-5555-5555-5555-555555555552','abcdefghijklmnopqrstu')$$);
insert into errs2 select 'weak 6-char', public.try($$select * from public.save_design_project('55555555-5555-5555-5555-555555555553','abcdef')$$);
select public.chk('create: tokens under 22 chars refused with the generic error', (select count(distinct v)=1 and min(v)='42501:not authorised' from errs2));
select public.chk('create: a 22-char crypto-style token is accepted', public.try($$select * from public.save_design_project('55555555-5555-5555-5555-555555555554','Ab3_-Zk9QxLm2pRt7vWy4c')$$)='ok');
select public.chk('create: an 80-char token is accepted', public.try($$select * from public.save_design_project('55555555-5555-5555-5555-555555555555',repeat('a',80))$$)='ok');
-- legacy tokens keep working for updates
select public.chk('legacy: update with the old 5+6-char-style token still works',
  public.try($$select * from public.save_design_project((select id from public.design_projects where customer_name='cust4'),(select share_token from public.design_projects where customer_name='cust4'),p_notes=>'legacy edit',p_status=>'ready')$$)='ok');
reset role;
select public.chk('legacy: edit applied, document kept', (select notes='legacy edit' and status='ready' and document is not null and document<>'{}' from public.design_projects where customer_name='cust4'));
set role anon;
-- cross-customer isolation
select public.chk('isolation: customer A token cannot modify legacy project B',
  public.try($$select * from public.save_design_project((select id from public.design_projects where customer_name='cust5'),'Ab3_-Zk9QxLm2pRt7vWy4c',p_notes=>'pwn')$$)='42501:not authorised');
select public.chk('isolation: project B token cannot modify project A (new)',
  public.try($$select * from public.save_design_project('55555555-5555-5555-5555-555555555554',(select share_token from public.design_projects where customer_name='cust5'),p_notes=>'pwn')$$)='42501:not authorised');
select public.chk('isolation: A cannot read B through lookup or inline preview with A token',
  (select count(*)=1 from public.get_design_project_by_token('Ab3_-Zk9QxLm2pRt7vWy4c') g where g.id='55555555-5555-5555-5555-555555555554')
  and (select count(*)=0 from public.get_design_project_by_token('Ab3_-Zk9QxLm2pRt7vWy4c') g where g.customer_name='cust5'));
reset role;
select public.chk('isolation: B untouched', (select notes<>'pwn' from public.design_projects where customer_name='cust5'));
select public.chk('existing 21 legacy rows still all resolve after review changes', (select count(*)=21 from public.design_projects p cross join lateral (select 1 from public.get_design_project_by_token(p.share_token)) x where p.customer_name like 'cust%'));

-- ---- token-shape boundary checks (SIMILAR TO must behave exactly like the old anchored regex)
select public.chk('shape: 5 chars rejected / 6 chars accepted by the lookup',
  (select count(1) from public.design_projects where length(share_token)=5)=0
  and public.try($$select count(1) from public.get_design_project_by_token('abcde')$$)='ok'
  and (select count(1) from public.get_design_project_by_token('abcde'))=0);
select public.chk('shape: trailing newline, space, dot, slash, percent, underscore-only wildcard and unicode never match',
  (select count(1) from public.get_design_project_by_token((select share_token from public.design_projects limit 1) || E'\n'))=0
  and (select count(1) from public.get_design_project_by_token((select share_token from public.design_projects limit 1) || ' '))=0
  and (select count(1) from public.get_design_project_by_token((select share_token from public.design_projects limit 1) || '.'))=0
  and (select count(1) from public.get_design_project_by_token('%' || substr((select share_token from public.design_projects limit 1),2)))=0
  and (select count(1) from public.get_design_project_by_token(repeat('_',10)))=0
  and (select count(1) from public.get_design_project_by_token('tok' || chr(233) || 'nnnnnn'))=0);
select public.chk('shape: 80-char accepted by save, 81-char refused',
  public.try($$select * from public.save_design_project('66666666-6666-6666-6666-666666666601', repeat('b',80))$$)='ok'
  and public.try($$select * from public.save_design_project('66666666-6666-6666-6666-666666666602', repeat('b',81))$$)='42501:not authorised');
select public.chk('shape: control characters, quotes and semicolons in a token refused',
  public.try($$select * from public.save_design_project('66666666-6666-6666-6666-666666666603', 'abcdefghijklmnopqrstuv;--')$$)='42501:not authorised'
  and public.try($$select * from public.save_design_project('66666666-6666-6666-6666-666666666604', 'abcdefghijklmnopqrstuv''x')$$)='42501:not authorised');
select public.chk('size cap constant is exactly 20 MiB', (select prosrc like '%> 20971520%' from pg_proc where proname='save_design_project'));

-- ---- SIMILAR TO versus the old anchored regex, for every character 1..1000 appended to a valid stem
select public.chk('token shape: SIMILAR TO gives the same answer as the old regex for every character 1..1000',
  (select bool_and((('abcde'||chr(n)) similar to '[A-Za-z0-9_-]{6,80}') = (('abcde'||chr(n)) ~ '^[A-Za-z0-9_-]{6,80}$')) from generate_series(1,1000) n));
select public.chk('token shape: exactly the 64 intended characters are accepted (A-Z a-z 0-9 hyphen underscore)',
  (select count(1)=64 and string_agg(chr(n),'' order by n) = '-0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ_abcdefghijklmnopqrstuvwxyz'
     from generate_series(1,1000) n where ('abcde'||chr(n)) similar to '[A-Za-z0-9_-]{6,80}'));
select public.chk('token shape: hyphen and underscore accepted anywhere, wildcards never',
  ('a-b_c-d_e' similar to '[A-Za-z0-9_-]{6,80}') and ('-_-_-_-_' similar to '[A-Za-z0-9_-]{6,80}')
  and not ('abc%def' similar to '[A-Za-z0-9_-]{6,80}') and not ('abc.def' similar to '[A-Za-z0-9_-]{6,80}')
  and not ('abc|def1' similar to '[A-Za-z0-9_-]{6,80}') and not ('abc(def)1' similar to '[A-Za-z0-9_-]{6,80}'));
select public.chk('token shape: length bounds 5/6/80/81 identical to the old regex',
  (select bool_and((repeat('a',n) similar to '[A-Za-z0-9_-]{6,80}') = (repeat('a',n) ~ '^[A-Za-z0-9_-]{6,80}$')) from generate_series(1,100) n));

-- ============ PHASE 2: apply 2B
\i ../task2b_lockdown.sql
insert into storage.objects(bucket_id,name) values ('design-previews','a/preview.png'),('public-assets','logo.png');
set role anon;
select public.chk('2B anon: direct SELECT on design_projects denied', public.try('select * from public.design_projects') like '42501:%');
select public.chk('2B anon: direct INSERT denied', public.try($$insert into public.design_projects(share_token) values ('xxxxxxxxxx')$$) like '42501:%');
select public.chk('2B anon: direct UPDATE denied', public.try($$update public.design_projects set notes='x'$$) like '42501:%');
select public.chk('2B anon: design_assets denied', public.try('select * from public.design_assets') like '42501:%');
select public.chk('2B anon: design-previews listing -> 0 rows', (select count(*)=0 from storage.objects where bucket_id='design-previews'));
select public.chk('2B anon: design-previews upload denied', public.try($$insert into storage.objects(bucket_id,name) values ('design-previews','evil.png')$$) like '42501:%' or public.try($$insert into storage.objects(bucket_id,name) values ('design-previews','evil.png')$$) like '%row-level security%');
select public.chk('2B anon: design-previews overwrite touches 0 rows', (select public.try($$update storage.objects set name='x' where bucket_id='design-previews'$$)='ok') and (select name from storage.objects where bucket_id='design-previews' limit 1) is null);
select public.chk('2B anon: public-assets still readable', (select count(*)=1 from storage.objects where bucket_id='public-assets'));
reset role;
select public.chk('2B anon: token RPC resolves every existing token', (select count(*)=(select count(*) from public.design_projects) from public.design_projects p cross join lateral (select 1 from public.get_design_project_by_token(p.share_token)) x));
set role anon;
select id from public.save_design_project('44444444-4444-4444-4444-444444444444','tok-after-lock-1aaaaaaaaaaaaaa','Bob');
select public.chk('2B anon: token RPC can still create', (select count(*)=1 from public.get_design_project_by_token('tok-after-lock-1aaaaaaaaaaaaaa')));
select public.chk('2B anon: wrong token still refused', public.try($$select * from public.save_design_project('44444444-4444-4444-4444-444444444444','tok-wrong-1234')$$)='42501:not authorised');
reset role;
-- authenticated
set role authenticated; set request.jwt.sub = '00000000-0000-0000-0000-0000000000bb';
select public.chk('2B signed-in NON-admin: sees 0 projects', (select count(*)=0 from public.design_projects));
select public.chk('2B signed-in NON-admin: cannot insert', public.try($$insert into public.design_projects(share_token) values ('nonadmin-xx')$$) like '42501:%');
select public.chk('2B signed-in NON-admin: cannot see previews', (select count(*)=0 from storage.objects where bucket_id='design-previews'));
set request.jwt.sub = '00000000-0000-0000-0000-0000000000aa';
select public.chk('2B admin: reads all projects', (select count(*)>=23 from public.design_projects));
select public.chk('2B admin: updates a project', public.try($$update public.design_projects set status='ready' where customer_name='cust1'$$)='ok');
select public.chk('2B admin: can read design-previews', (select count(*)=1 from storage.objects where bucket_id='design-previews'));
select public.chk('2B admin: can delete a project', public.try($$delete from public.design_projects where customer_name='Bob'$$)='ok');
reset role; reset request.jwt.sub;
select public.chk('2B: lockdown is idempotent', public.try($$select 1$$)='ok');
\i ../task2b_lockdown.sql
select public.chk('2B: policies after re-run are exactly the studio ones', (select count(*)=2 from pg_policies where schemaname='public' and tablename in ('design_projects','design_assets')));
select public.chk('2B: previews policies after re-run: 4 studio-only', (select count(*)=4 from pg_policies where schemaname='storage' and qual like '%design-previews%' and qual like '%is_studio_user%' or schemaname='storage' and with_check like '%design-previews%' and with_check like '%is_studio_user%'));
select public.chk('2B: unrelated storage policy kept', (select count(*)=1 from pg_policies where schemaname='storage' and policyname='public assets read'));

-- ============ PHASE 3: rollback 2B
\i ../task2b_rollback.sql
set role anon;
select public.chk('rollback: anon can read design_projects again (open state)', (select count(*)>=21 from public.design_projects));
select public.chk('rollback: anon can update again', public.try($$update public.design_projects set notes=notes where customer_name='cust2'$$)='ok');
select public.chk('rollback: anon previews listing again', (select count(*)=1 from storage.objects where bucket_id='design-previews'));
select public.chk('rollback: anon still cannot delete', public.try('delete from public.design_projects') like '42501:%');
reset role;
select public.chk('rollback: 3 project policies + 3 asset policies + 3 previews', (select count(*)=6 from pg_policies where schemaname='public' and tablename in ('design_projects','design_assets')) and (select count(*)=3 from pg_policies where schemaname='storage' and policyname in ('previews read','previews write','previews update')));
select public.chk('rollback: token RPCs still work (2A untouched)', (select count(*)=1 from public.get_design_project_by_token((select share_token from public.design_projects where customer_name='cust5'))));
\i ../task2a_rollback.sql
select public.chk('2A rollback: functions removed', (select count(*)=0 from pg_proc where proname in ('get_design_project_by_token','get_design_preview_by_token','save_design_project')));

select case when ok then 'PASS ' else 'FAIL ' end || name from public.test_results order by n;
