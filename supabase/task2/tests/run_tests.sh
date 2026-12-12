#!/bin/bash
# Local PG16 test of task2a / 2b / rollback. Run as the postgres user.
set -u
BIN=/usr/lib/postgresql/16/bin; D=/var/tmp/pgtask2/data; S=/var/tmp/pgtask2/sock
HERE=$(cd "$(dirname "$0")" && pwd); SQL="$HERE/.."
PORT=55432
# guard: live scripts must not contain characters that Markdown rendering tends to escape
for f in task2a_additive task2a_rollback task2a_precheck task2a_fingerprint task2a_verify task2b_lockdown task2b_rollback; do
  if grep -q '[\\~*]' "$HERE/../$f.sql"; then echo "FAIL forbidden character (backslash, tilde or star) in $f.sql"; fi
done
[ -z "$(grep -l '[\\~*]' $HERE/../task2[ab]_*.sql 2>/dev/null)" ] && echo "PASS no backslash, tilde or star in any live script"
export PGOPTIONS='-c check_function_bodies=off'
$BIN/pg_ctl -D $D -m immediate stop >/dev/null 2>&1
rm -rf /var/tmp/pgtask2; mkdir -p $D $S
$BIN/initdb -D $D -A trust >/dev/null && $BIN/pg_ctl -D $D -o "-p $PORT -k $S -c listen_addresses=''" -w -l /var/tmp/pgtask2/log start >/dev/null
P="$BIN/psql -h $S -p $PORT -X -q -v ON_ERROR_STOP=1 -d postgres"
$P -f "$HERE/stubs.sql" >/dev/null || { echo STUB FAIL; exit 1; }
$P -f "$SQL/task2a_additive.sql" || { echo 2A FAIL; exit 1; }
cd "$HERE"
$P -f tests.sql > /var/tmp/pgtask2/out.txt 2>&1
grep -E "^ ?(PASS|FAIL)" /var/tmp/pgtask2/out.txt
grep -E "ERROR|FATAL" /var/tmp/pgtask2/out.txt | head
echo "--- PASS: $(grep -c '^ *PASS' /var/tmp/pgtask2/out.txt)  FAIL: $(grep -c '^ *FAIL' /var/tmp/pgtask2/out.txt)"
$BIN/pg_ctl -D $D -m immediate stop >/dev/null
