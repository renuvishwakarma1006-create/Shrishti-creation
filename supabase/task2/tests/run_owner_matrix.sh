#!/bin/bash
# Runs the 2A verification script under different function-owner setups on a disposable local PG16.
# Owner is NOT a superuser, to mimic Supabase's `postgres` role (not superuser, but BYPASSRLS).
BIN=/usr/lib/postgresql/16/bin; D=/var/tmp/pgmatrix/data; S=/var/tmp/pgmatrix/sock; PORT=55434
HERE=$(cd "$(dirname "$0")" && pwd); SQL="$HERE/.."; export PGOPTIONS='-c check_function_bodies=off'
$BIN/pg_ctl -D $D -m immediate stop >/dev/null 2>&1; rm -rf /var/tmp/pgmatrix; mkdir -p $D $S
$BIN/initdb -D $D -A trust >/dev/null && $BIN/pg_ctl -D $D -o "-p $PORT -k $S -c listen_addresses=''" -w -l /var/tmp/pgmatrix/log start >/dev/null
SU="$BIN/psql -h $S -p $PORT -X -q -d postgres"
$SU -v ON_ERROR_STOP=1 -f "$HERE/stubs.sql" >/dev/null
run_case() { # name, role attrs, owns tables? (1/0)
  local name=$1 attrs=$2 owns=$3 role="own_$1"
  $SU -c "create role $role login nosuperuser $attrs" >/dev/null
  $SU -c "grant anon, authenticated to $role; grant usage, create on schema public to $role" >/dev/null
  if [ "$owns" = 1 ]; then for t in design_projects design_assets; do $SU -c "alter table public.$t owner to $role" >/dev/null; done
  else for t in design_projects design_assets; do $SU -c "alter table public.$t owner to postgres" >/dev/null; done; $SU -c "grant select, insert, update, delete on public.design_projects, public.design_assets to $role" >/dev/null; fi
  $SU -c "drop function if exists public.get_design_project_by_token(text), public.get_design_preview_by_token(text), public.save_design_project(uuid,text,text,text,text,jsonb,jsonb,text,text)" >/dev/null
  local P="$BIN/psql -h $S -p $PORT -X -q -U $role -d postgres"
  $P -v ON_ERROR_STOP=1 -f "$SQL/task2a_additive.sql" >/dev/null 2>&1 || { echo "[$name] APPLY FAILED"; return; }
  local V="$P"; [ "$owns" = 0 ] && V="$SU"   # negative control: functions owned by a role that is neither table owner nor BYPASSRLS; verify as superuser
  local out; out=$($V -f "$SQL/task2a_verify.sql" 2>&1)
  echo "[$name] role attrs: $(echo $attrs) | owns tables: $owns | PASS=$(echo "$out" | grep -c '^PASS') FAIL=$(echo "$out" | grep -c '^FAIL')"
  echo "$out" | grep -E '^FAIL|C0 |ERROR' | sed 's/^ERROR:  //;s/^/    /'
}
run_case bypass_owner  "bypassrls"   1
run_case plain_owner   "nobypassrls" 1
run_case negative_ctrl "nobypassrls" 0
$BIN/pg_ctl -D $D -m immediate stop >/dev/null
