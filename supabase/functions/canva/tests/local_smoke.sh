#!/bin/bash
# Runs the REAL canva/index.ts under Deno on this machine against a mock Supabase (no network, no production access, no real Canva).
# Needs Deno on PATH (npm i deno). Usage: supabase/functions/canva/tests/local_smoke.sh
set -u
HERE=$(cd "$(dirname "$0")" && pwd); ROOT=$HERE/../../../..
node "$HERE/mock_supabase.cjs" >/dev/null 2>&1 & MOCK=$!
SUPABASE_URL=http://127.0.0.1:54399 SUPABASE_SERVICE_ROLE_KEY=dummy CANVA_CLIENT_ID=cid CANVA_CLIENT_SECRET=csecret CANVA_REDIRECT_URI=https://shrishti-creation.vercel.app/canva/callback CANVA_TOKEN_KEY=$(head -c32 /dev/urandom | base64) deno run --no-check --allow-net --allow-env "$ROOT/supabase/functions/canva/index.ts" >/dev/null 2>&1 & FN=$!
sleep 8; pass=0; fail=0
check(){ if [ "$2" = "$3" ]; then pass=$((pass+1)); echo "PASS $1"; else fail=$((fail+1)); echo "FAIL $1 (got $3, want $2)"; fi; }
code(){ curl -s -o /dev/null -w "%{http_code}" -X POST http://127.0.0.1:8000 -H 'content-type: application/json' "${@:2}" -d "$1"; }
check "no token -> 401" 401 "$(code '{"action":"status"}')"
check "bad token -> 401" 401 "$(code '{"action":"status"}' -H 'authorization: Bearer nope')"
check "signed-in status -> 200" 200 "$(code '{"action":"status"}' -H 'authorization: Bearer good')"
check "foreign origin -> 403" 403 "$(code '{"action":"status"}' -H 'authorization: Bearer good' -H 'origin: https://evil.example')"
check "start -> 200 with authorize url" 200 "$(code '{"action":"start"}' -H 'authorization: Bearer good')"
check "customer admin-status -> 403" 403 "$(code '{"action":"admin-status"}' -H 'authorization: Bearer good')"
check "admin admin-status -> 200" 200 "$(code '{"action":"admin-status"}' -H 'authorization: Bearer admin')"
check "callback with unknown state -> 400" 400 "$(code '{"action":"callback","code":"x","state":"y"}' -H 'authorization: Bearer good')"
check "GET -> 405" 405 "$(curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:8000)"
kill $FN $MOCK 2>/dev/null; echo "--- PASS: $pass FAIL: $fail"
