# Task 2 — secure design_projects (not yet applied to live)

Order: 1) `task2a_additive.sql`  2) deploy Edge Function `design-preview`  3) deploy website  4) `task2b_lockdown.sql`.
Rollbacks: `task2a_rollback.sql`, `task2b_rollback.sql`.

Tests (local, disposable PG16): `su postgres -s /bin/bash -c "bash supabase/task2/tests/run_tests.sh"`
Edge Function: `node --experimental-strip-types --test supabase/functions/design-preview/tests/handler.test.ts`
Browser: `tests/e2e_*.mjs` (mocked Supabase / sample mode; need a built `dist`).
