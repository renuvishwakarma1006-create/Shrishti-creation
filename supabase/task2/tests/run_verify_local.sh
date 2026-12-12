#!/bin/bash
# Runs precheck + fingerprint + verify + fingerprint on a disposable local PG16 and compares fingerprints.
BIN=/usr/lib/postgresql/16/bin; D=/var/tmp/pgverify/data; S=/var/tmp/pgverify/sock; PORT=55433
HERE=$(cd "$(dirname "$0")" && pwd); SQL="$HERE/.."; export PGOPTIONS='-c check_function_bodies=off'
$BIN/pg_ctl -D $D -m immediate stop >/dev/null 2>&1; rm -rf /var/tmp/pgverify; mkdir -p $D $S
$BIN/initdb -D $D -A trust >/dev/null && $BIN/pg_ctl -D $D -o "-p $PORT -k $S -c listen_addresses=''" -w -l /var/tmp/pgverify/log start >/dev/null
P="$BIN/psql -h $S -p $PORT -X -q -d postgres"
$P -v ON_ERROR_STOP=1 -f "$HERE/stubs.sql" >/dev/null
# the stub DB has no studio policies on storage; add a couple of preview objects like live
$P -c "insert into storage.objects(bucket_id,name) values ('design-previews','a/preview.png')" >/dev/null
$P -x -f "$SQL/task2a_precheck.sql" 2>&1 | grep -E "postgres_|name_clashes|triggers" 
$P -t -A -f "$SQL/task2a_fingerprint.sql" > /var/tmp/pgverify/fp_before.txt
$P -v ON_ERROR_STOP=1 -f "$SQL/task2a_additive.sql" || { echo APPLY FAIL; exit 1; }
$P -f "$SQL/task2a_verify.sql" 2>&1 | sed 's/^psql:[^ ]* //' | grep -E "PASS|FAIL|INFO|ERROR" 
$P -t -A -f "$SQL/task2a_fingerprint.sql" > /var/tmp/pgverify/fp_after.txt
echo "--- fingerprints (before | after):"; cat /var/tmp/pgverify/fp_before.txt; cat /var/tmp/pgverify/fp_after.txt
python3 - <<'PY'
b=open('/var/tmp/pgverify/fp_before.txt').read().strip().split('|'); a=open('/var/tmp/pgverify/fp_after.txt').read().strip().split('|')
print('identical except functions_present:', b[:-1]==a[:-1], '| functions_present', b[-1], '->', a[-1])
PY
$P -t -A -c "select count(*) from public.design_projects where id::text like 'ffffffff%'" | sed 's/^/leftover test rows: /'
$BIN/pg_ctl -D $D -m immediate stop >/dev/null
