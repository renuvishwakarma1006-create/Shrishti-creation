-- ============================================================================
-- Task 2A verification. Run AFTER 2A is applied. ONE statement; it ALWAYS ends with RAISE EXCEPTION,
-- so PostgreSQL rolls back everything it did: the test project, the test edits to a legacy row and the
-- temporary "lockdown" simulation. The report comes back as the error message (VERIFY_REPORT).
-- Nothing persists. Confirm with task2a_fingerprint.sql before/after.
-- ============================================================================
do $verify$
declare
  v_out     text := '';
  v_tokens  text[];
  v_tok     text;
  v_n       int;
  v_s       text;
  v_bad     int;
  v_len     bigint;
  v_inline  int;
  v_inline_one int;
  v_expect_inline int;
  v_legacy  record;
  v_docmd5  text;
  v_new_tok constant text := 'Zx9_verify-Token-0123456789abcdef';
  v_id1     constant uuid := 'ffffffff-ffff-4fff-8fff-ffffffffffff';
  v_id2     constant uuid := 'ffffffff-ffff-4fff-8fff-fffffffffffe';
  r         record;
begin
  -- Gather facts as the owner, before any role switch.
  select array_agg(share_token order by created_at, id), count(1) filter (where preview_data_url like 'data:%')
    into v_tokens, v_expect_inline from public.design_projects;
  select id, share_token, md5(document::text) as dmd5 into v_legacy
    from public.design_projects order by created_at, id limit 1;
  v_out := v_out || format('INFO existing projects=%s inline_previews=%s', cardinality(v_tokens), v_expect_inline) || chr(10);

  ------------------------------------------------------------------ A. legacy links (as anon)
  set local role anon;
  v_bad := 0; v_len := 0; v_inline := 0;
  foreach v_tok in array v_tokens loop
    select count(1), coalesce(sum(length(g.preview_data_url)),0), count(1) filter (where g.preview_data_url = 'inline:')
      into v_n, v_len, v_inline_one from public.get_design_project_by_token(v_tok) g;
    if v_n <> 1 then v_bad := v_bad + 1; end if;
    v_inline := v_inline + v_inline_one;
  end loop;
  v_out := v_out || format('%s A1 every existing token resolves to exactly one row (bad=%s of %s)', case when v_bad=0 then 'PASS' else 'FAIL' end, v_bad, cardinality(v_tokens)) || chr(10);
  v_out := v_out || format('%s A2 inline previews reported as marker only (markers=%s, expected=%s)', case when v_inline=v_expect_inline then 'PASS' else 'FAIL' end, v_inline, v_expect_inline) || chr(10);

  v_bad := 0;
  foreach v_tok in array v_tokens loop
    select count(1) into v_n from public.get_design_project_by_token(v_tok) g where g.preview_data_url like 'data:%';
    v_bad := v_bad + v_n;
  end loop;
  v_out := v_out || format('%s A3 no lookup returns base64 (rows with data: = %s)', case when v_bad=0 then 'PASS' else 'FAIL' end, v_bad) || chr(10);

  v_bad := 0; v_n := 0;
  foreach v_tok in array v_tokens loop
    v_s := public.get_design_preview_by_token(v_tok);
    if v_s is not null then v_n := v_n + 1; if v_s not like 'data:image/%' then v_bad := v_bad + 1; end if; end if;
  end loop;
  v_out := v_out || format('%s A4 on-demand inline preview returns an image only for inline rows (returned=%s, expected=%s, malformed=%s)', case when v_bad=0 and v_n=v_expect_inline then 'PASS' else 'FAIL' end, v_n, v_expect_inline, v_bad) || chr(10);

  select count(1) into v_n from public.get_design_project_by_token('nosuchtoken-123456')
     ; select v_n + count(1) into v_n from public.get_design_project_by_token('a b');
  select v_n + count(1) into v_n from public.get_design_project_by_token('%%%%%%%%%%');
  select v_n + count(1) into v_n from public.get_design_project_by_token(null);
  v_out := v_out || format('%s A5 unknown / malformed / wildcard / null tokens return nothing (rows=%s)', case when v_n=0 and public.get_design_preview_by_token('nosuchtoken-123456') is null then 'PASS' else 'FAIL' end, v_n) || chr(10);

  ------------------------------------------------------------------ B. create / update / isolation (as anon)
  perform id from public.save_design_project(v_id1, v_new_tok, 'Verify', 'prod', 'tpl', '{"objects":[1,2,3]}', '{"q":"10"}', 'first', 'draft');
  v_out := v_out || 'PASS B1 anon can create a project with a 33-char token' || chr(10);

  perform id from public.save_design_project(v_id1, v_new_tok, p_notes => 'second', p_status => 'ready');
  reset role;
  select document, customer_name, notes, status, preview_data_url into r from public.design_projects where id = v_id1;
  v_out := v_out || format('%s B2 NULL keeps stored values (document=%s name=%s notes=%s status=%s)',
     case when r.document->'objects' = '[1,2,3]' and r.customer_name='Verify' and r.notes='second' and r.status='ready' and r.preview_data_url='' then 'PASS' else 'FAIL' end,
     r.document::text, r.customer_name, r.notes, r.status) || chr(10);
  set local role anon;

  begin perform id from public.save_design_project(v_id1, 'wrong-token-12345', p_notes => 'pwn'); v_s := 'no error';
  exception when others then v_s := sqlstate||':'||sqlerrm; end;
  v_out := v_out || format('%s B3 wrong token on an existing id -> %s', case when v_s='42501:not authorised' then 'PASS' else 'FAIL' end, v_s) || chr(10);

  begin perform id from public.save_design_project(v_id2, v_new_tok); v_s := 'no error';
  exception when others then v_s := sqlstate||':'||sqlerrm; end;
  v_out := v_out || format('%s B4 new id with a token another project owns -> %s', case when v_s='42501:not authorised' then 'PASS' else 'FAIL' end, v_s) || chr(10);

  begin perform id from public.save_design_project(v_id2, v_legacy.share_token); v_s := 'no error';
  exception when others then v_s := sqlstate||':'||sqlerrm; end;
  v_out := v_out || format('%s B5 cannot CREATE a project reusing a legacy token -> %s', case when v_s='42501:not authorised' then 'PASS' else 'FAIL' end, v_s) || chr(10);

  begin perform id from public.save_design_project(v_id2, 'abcdefghij'); v_s := 'no error';
  exception when others then v_s := sqlstate||':'||sqlerrm; end;
  v_out := v_out || format('%s B6 cannot CREATE with a weak (10-char) token -> %s', case when v_s='42501:not authorised' then 'PASS' else 'FAIL' end, v_s) || chr(10);

  begin perform id from public.save_design_project(v_legacy.id, v_new_tok, p_notes => 'pwn'); v_s := 'no error';
  exception when others then v_s := sqlstate||':'||sqlerrm; end;
  v_out := v_out || format('%s B7 one customer''s token cannot modify a legacy customer''s project -> %s', case when v_s='42501:not authorised' then 'PASS' else 'FAIL' end, v_s) || chr(10);

  begin perform id from public.save_design_project(v_id1, v_new_tok, p_status => 'hacked'); v_s := 'no error';
  exception when others then v_s := sqlstate||':'||sqlerrm; end;
  v_out := v_out || format('%s B8 invalid status rejected -> %s', case when v_s like '22023:%' then 'PASS' else 'FAIL' end, v_s) || chr(10);

  -- legacy project still updatable with its OWN legacy token (null document = kept)
  perform id from public.save_design_project(v_legacy.id, v_legacy.share_token, p_notes => 'verify-edit');
  reset role;
  select notes, md5(document::text) into v_s, v_docmd5 from public.design_projects where id = v_legacy.id;
  v_out := v_out || format('%s B9 legacy project updates with its legacy token and keeps its document', case when v_s='verify-edit' and v_docmd5=v_legacy.dmd5 then 'PASS' else 'FAIL' end) || chr(10);

  ------------------------------------------------------------------ C. simulate 2B inside this transaction
  -- Everything below is rolled back with the rest. Proves the functions keep working once anon has no
  -- table access (i.e. that the function owner bypasses RLS), before 2B is ever applied for real.
  for r in select policyname, tablename from pg_policies where schemaname='public' and tablename in ('design_projects','design_assets') loop
    execute format('drop policy %I on public.%I', r.policyname, r.tablename);
  end loop;
  -- C0 is the row-level-security proof: anon still holds its table privileges here, but with RLS on and
  -- NO policy every row is hidden from a direct query, while the function (owner bypasses RLS) still
  -- returns the row.
  set local role anon;
  select count(1) into v_n from public.design_projects;
  select count(1) into v_bad from public.get_design_project_by_token(v_legacy.share_token);
  v_out := v_out || format('%s C0 (simulated 2B) RLS hides every row from a direct anon query (%s rows) yet the function still returns the project (%s row)', case when v_n=0 and v_bad=1 then 'PASS' else 'FAIL' end, v_n, v_bad) || chr(10);
  reset role;
  revoke all on public.design_projects from anon;
  revoke all on public.design_assets   from anon;
  set local role anon;
  begin perform count(1) from public.design_projects; v_s := 'no error';
  exception when others then v_s := sqlstate; end;
  v_out := v_out || format('%s C1 (simulated 2B) anon is denied direct table access (%s)', case when v_s='42501' then 'PASS' else 'FAIL' end, v_s) || chr(10);
  v_bad := 0;
  foreach v_tok in array v_tokens loop
    select count(1) into v_n from public.get_design_project_by_token(v_tok);
    if v_n <> 1 then v_bad := v_bad + 1; end if;
  end loop;
  v_out := v_out || format('%s C2 (simulated 2B) all existing tokens still resolve through the function (bad=%s)', case when v_bad=0 then 'PASS' else 'FAIL' end, v_bad) || chr(10);
  begin perform id from public.save_design_project(v_legacy.id, v_legacy.share_token, p_notes => 'after-lock'); v_s := 'ok';
  exception when others then v_s := sqlstate||':'||sqlerrm; end;
  v_out := v_out || format('%s C3 (simulated 2B) token update still works (%s)', case when v_s='ok' then 'PASS' else 'FAIL' end, v_s) || chr(10);
  begin perform id from public.save_design_project(v_id2, 'Q7_second-Verify-Token-9876543210zz'); v_s := 'ok';
  exception when others then v_s := sqlstate||':'||sqlerrm; end;
  v_out := v_out || format('%s C4 (simulated 2B) token create still works (%s)', case when v_s='ok' then 'PASS' else 'FAIL' end, v_s) || chr(10);
  reset role;

  ------------------------------------------------------------------ D. privileges
  v_out := v_out || format('%s D1 execute: anon+authenticated yes, PUBLIC no (all 3 functions)',
    case when has_function_privilege('anon','public.get_design_project_by_token(text)','execute')
          and has_function_privilege('anon','public.get_design_preview_by_token(text)','execute')
          and has_function_privilege('anon','public.save_design_project(uuid,text,text,text,text,jsonb,jsonb,text,text)','execute')
          and has_function_privilege('authenticated','public.save_design_project(uuid,text,text,text,text,jsonb,jsonb,text,text)','execute')
          and not has_function_privilege('public','public.save_design_project(uuid,text,text,text,text,jsonb,jsonb,text,text)','execute')
          and not has_function_privilege('public','public.get_design_project_by_token(text)','execute')
         then 'PASS' else 'FAIL' end) || chr(10);
  select count(1) into v_n from pg_proc p join pg_namespace n on n.oid=p.pronamespace
    where n.nspname='public' and p.proname in ('get_design_project_by_token','get_design_preview_by_token','save_design_project')
      and p.prosecdef and p.proconfig @> array['search_path=""'];
  v_out := v_out || format('%s D2 all 3 functions are SECURITY DEFINER with search_path="" (%s/3)', case when v_n=3 then 'PASS' else 'FAIL' end, v_n) || chr(10);

  -- Always abort: this rolls back the test project, the legacy test edits and the lockdown simulation.
  raise exception '%', 'VERIFY_REPORT (everything below was rolled back)' || chr(10) || v_out using errcode = 'P0001';
end
$verify$;
