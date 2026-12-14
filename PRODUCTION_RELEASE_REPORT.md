# PRODUCTION RELEASE REPORT: migration 003 and the Canva function

Status: **REVIEW ONLY. Nothing has been applied, merged or deployed to production.** `main` is still `6ca58af`; the live site, the live database and the live Edge Functions are unchanged. The only production contact was read-only catalogue queries (table, column, policy, grant and function listings plus row counts) used to check compatibility. No customer rows were read.

## 1. Migration 003: complete SQL (`supabase/migrations/20261214_003_services_canva.sql`)

```sql
-- Migration 003 (PREPARED, NOT APPLIED): services catalogue, orders, customer enquiry link, Canva connection tables.
-- Additive only: new tables and two new nullable/defaulted columns. Nothing is dropped or rewritten.
-- Requires explicit owner approval before it is applied to live. Rollback: 20261214_003_services_canva_rollback.sql
-- Apply order: 1) this migration  2) deploy function canva  3) redeploy submit-enquiry (then set LINK_ENQUIRIES_TO_USER=true).
begin;

create table if not exists public.service_categories (
  id          text primary key,
  name        text not null,
  description text not null default '',
  accent      text not null default '#1e2024',
  sort_order  integer not null default 0,
  status      text not null default 'active' check (status in ('active', 'inactive')),
  created_at  timestamptz not null default now()
);

create table if not exists public.services (
  id          text primary key,
  category_id text not null references public.service_categories (id) on delete cascade,
  title       text not null,
  description text not null default '',
  image       text not null default '',
  price_from  numeric(10,2) check (price_from is null or price_from >= 0),
  price_note  text not null default '',
  canva_spec  jsonb,
  delivery_note text not null default '',
  status      text not null default 'active' check (status in ('active', 'inactive')),
  sort_order  integer not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists services_category_idx on public.services (category_id);

create table if not exists public.orders (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid references auth.users (id) on delete set null,
  enquiry_id     uuid references public.enquiries (id) on delete set null,
  customer_name  text not null default '',
  customer_phone text not null default '',
  service_title  text not null default '',
  quantity       text not null default '',
  amount         numeric(10,2) check (amount is null or amount >= 0),
  design_url     text not null default '',
  status         text not null default 'enquiry_received' check (status in ('enquiry_received', 'awaiting_quotation', 'awaiting_confirmation', 'confirmed', 'design_in_progress', 'awaiting_customer_approval', 'ready_for_printing', 'completed', 'cancelled')),
  notes          text not null default '',
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create index if not exists orders_user_idx on public.orders (user_id);

-- Customers can see their own enquiries once the submit-enquiry function stores user_id.
alter table public.enquiries add column if not exists user_id uuid references auth.users (id) on delete set null;
create index if not exists enquiries_user_idx on public.enquiries (user_id);

alter table public.portfolio_items add column if not exists description text not null default '';

-- Canva: server-only token storage (no client policies at all).
create table if not exists public.canva_oauth_states (
  state_hash        text primary key,
  user_id           uuid not null references auth.users (id) on delete cascade,
  code_verifier_enc text not null,
  created_at        timestamptz not null default now(),
  expires_at        timestamptz not null
);

create table if not exists public.canva_connections (
  user_id           uuid primary key references auth.users (id) on delete cascade,
  canva_user_id     text not null default '',
  display_name      text not null default '',
  scopes            text[] not null default '{}',
  access_token_enc  text not null,
  refresh_token_enc text not null,
  expires_at        timestamptz not null,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

create table if not exists public.canva_designs (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references auth.users (id) on delete cascade,
  canva_design_id text not null,
  title           text not null default '',
  service_id      text not null default '',
  edit_url        text not null default '',
  view_url        text not null default '',
  thumbnail_url   text not null default '',
  export_url      text not null default '',
  notes           text not null default '',
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  unique (user_id, canva_design_id)
);

-- Row level security
alter table public.service_categories enable row level security;
alter table public.services           enable row level security;
alter table public.orders             enable row level security;
alter table public.canva_oauth_states enable row level security;
alter table public.canva_connections  enable row level security;
alter table public.canva_designs      enable row level security;

create policy service_categories_read  on public.service_categories for select to anon, authenticated using (status = 'active' or public.is_studio_user());
create policy service_categories_write on public.service_categories for all    to authenticated using (public.is_studio_user()) with check (public.is_studio_user());
create policy services_read  on public.services for select to anon, authenticated using (status = 'active' or public.is_studio_user());
create policy services_write on public.services for all    to authenticated using (public.is_studio_user()) with check (public.is_studio_user());

create policy orders_read_own     on public.orders for select to authenticated using (user_id = auth.uid() or public.is_studio_user());
create policy orders_studio_write on public.orders for all    to authenticated using (public.is_studio_user()) with check (public.is_studio_user());

create policy canva_designs_read_own on public.canva_designs for select to authenticated using (user_id = auth.uid() or public.is_studio_user());
create policy canva_designs_delete_own on public.canva_designs for delete to authenticated using (user_id = auth.uid());

create policy enquiries_read_own on public.enquiries for select to authenticated using (user_id = auth.uid());

-- New public tables inherit broad default grants on Supabase. Row level security already denies writes, but the anonymous role
-- gets no write privileges at all on the studio-managed tables (defence in depth).
revoke insert, update, delete, truncate on public.service_categories, public.services from anon;
revoke all on public.orders from anon;

-- enquiries.user_id may only ever be set by the server (service role) from a verified login, or equal to the caller's own id.
-- The existing public INSERT policy stays untouched, so without this guard a visitor could file an enquiry under another customer's id.
create or replace function public.enquiries_guard_user_id() returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  if new.user_id is not null and new.user_id is distinct from auth.uid() and coalesce(auth.role(), '') <> 'service_role' then
    new.user_id := null;
  end if;
  return new;
end $$;
create trigger enquiries_guard_user_id before insert on public.enquiries for each row execute function public.enquiries_guard_user_id();

-- Token tables: nothing is granted to browser roles. Only the Edge Functions (service role) can touch them.
revoke all on public.canva_oauth_states from anon, authenticated;
revoke all on public.canva_connections  from anon, authenticated;
revoke insert, update on public.canva_designs from anon, authenticated;
revoke all on public.canva_designs from anon;

create trigger services_touch before update on public.services for each row execute function public.touch_updated_at();
create trigger orders_touch   before update on public.orders   for each row execute function public.touch_updated_at();

commit;
```

## 2. What every statement does

| Object | Change | Detail |
|---|---|---|
| `service_categories` | NEW table | text id, name, description, accent colour, sort order, status (active/inactive), created_at. RLS on. |
| `services` | NEW table | FK to categories (cascade), title, description, image, `price_from` (>= 0 or null), price note, `canva_spec` jsonb, `delivery_note`, status, sort order, timestamps. Index `services_category_idx`. RLS on. Trigger `services_touch` keeps `updated_at` current. |
| `orders` | NEW table | uuid id, `user_id` FK auth.users (set null on delete), `enquiry_id` FK enquiries (set null), customer name/phone, service title, quantity, amount (>= 0 or null), design link, status limited to the 9 agreed statuses, notes, timestamps. Index `orders_user_idx`. RLS on. Trigger `orders_touch`. |
| `enquiries.user_id` | NEW nullable column + index `enquiries_user_idx` | FK to auth.users (set null). No default, so existing rows are not rewritten (metadata-only change, 5 rows). |
| `portfolio_items.description` | NEW column | text, default empty string. Existing rows read as empty. |
| `canva_oauth_states` | NEW table | hashed single-use state, encrypted PKCE verifier, expiry. RLS on, **all privileges revoked from anon and authenticated**. |
| `canva_connections` | NEW table | per-customer encrypted access and refresh tokens. RLS on, **all privileges revoked from anon and authenticated**. |
| `canva_designs` | NEW table | design references only (id, title, links, service, notes). `unique(user_id, canva_design_id)`. Customers may read and delete their own rows; insert and update are revoked from browsers (only the Edge Function writes). |
| Policies (new) | 9 | `service_categories_read/_write`, `services_read/_write` (public sees active rows; studio sees and edits all), `orders_read_own` (own rows or studio), `orders_studio_write` (studio only), `canva_designs_read_own`, `canva_designs_delete_own`, `enquiries_read_own` (a signed-in customer sees only enquiries whose `user_id` is theirs; the existing studio-only read policy is untouched). |
| Grants/revokes | defence in depth | anon loses insert/update/delete/truncate on services and categories and everything on orders; token tables revoked from both browser roles; anon loses all on canva_designs. |
| Function + trigger (new in this review) | `enquiries_guard_user_id()` + trigger `enquiries_guard_user_id` (BEFORE INSERT) | **Found during the production check:** the live enquiries INSERT policy is `with check (true)` for everyone. Without a guard, any visitor could file an enquiry carrying another customer's `user_id` and have it appear in that customer's list. The trigger clears `user_id` unless it equals the caller's own id or the caller is the server (service role). |
| Existing functions used | `is_studio_user()`, `touch_updated_at()` | Both exist in production (verified). Not modified. |

Nothing is dropped, renamed or rewritten. No existing policy, grant, trigger or function is changed.

## 3. Exact rollback (`20261214_003_services_canva_rollback.sql`)

```sql
-- Rollback for migration 003. Drops ONLY objects that migration 003 created.
-- WARNING: this deletes any rows in services, orders and the Canva tables created after 003 was applied. Export first.
begin;
drop trigger if exists enquiries_guard_user_id on public.enquiries;
drop function if exists public.enquiries_guard_user_id();
drop policy if exists enquiries_read_own on public.enquiries;
drop table if exists public.canva_designs;
drop table if exists public.canva_connections;
drop table if exists public.canva_oauth_states;
drop table if exists public.orders;
drop table if exists public.services;
drop table if exists public.service_categories;
drop index if exists public.enquiries_user_idx;
alter table public.enquiries drop column if exists user_id;
alter table public.portfolio_items drop column if exists description;
commit;
```

Verification (scratch PostgreSQL, test `m003_test.sql`): a snapshot hash of every public table's columns, defaults and nullability, all policies, indexes, triggers, functions, table grants and RLS flags, plus an md5 of every row of `enquiries` and `portfolio_items`, is taken before the migration. After "apply then rollback" the hash is **identical** (PASS). The check was proven sensitive: deleting one drop line from the rollback made it FAIL. A second test confirms an enquiry that existed before stays after rollback. **Data caveat:** rollback deletes rows that were created in the NEW tables after the migration (orders, services, saved Canva designs, Canva connections) and the `user_id` / `description` values; export first. Existing customer enquiries, portfolio items and accounts are never touched.

## 4. Check against the current production schema (read-only)

| Check | Result |
|---|---|
| Production tables | admin_profiles, categories, design_assets, design_projects, enquiries, portfolio_items, product_print_options, products, templates, website_settings. **No name collision** with the 6 new tables or 3 new indexes. |
| `enquiries` columns | id, project_id, share_token, customer_name, customer_phone, product_id, product_name, template_name, quantity, print_options, notes, preview_url, channel, status, created_at. **No `user_id`**: the new column does not conflict. |
| `portfolio_items` columns | id, title, type, image, status, sort_order, created_at. **No `description`.** |
| Existing enquiries policies | insert (everyone, `true`), read / update / delete (studio only via `is_studio_user()`). The new read-own policy is additive (permissive policies combine with OR), so staff access is unchanged. |
| Dependencies | `is_studio_user()` (SECURITY DEFINER, returns boolean) and `touch_updated_at()` (trigger) exist. `auth.uid()`, `auth.role()` and `gen_random_uuid()` exist. |
| Triggers on enquiries | none today, so the guard cannot clash. |
| Event triggers | `ensure_rls` (auto-enables RLS on new public tables) is present; compatible (migration enables RLS explicitly anyway). |
| Row counts | enquiries 5, portfolio_items 0, auth users 1. |
| Version | Production is PostgreSQL 17.12; the scratch test cluster is 16 (no 17 binaries available), so a 17-specific behaviour difference cannot be ruled out, though nothing used here is version-specific. |
| Not checked | The live ACL of `service_role` on `enquiries` could not be read through the permitted catalogue view; Supabase's service role bypasses RLS and the `submit-enquiry` function already writes with it. |

## 5. Could it affect existing things?

- **Customers/authentication:** no auth table is altered. New FKs reference `auth.users` with `set null` / `cascade` only for the new rows; deleting a user would remove that user's Canva rows (intended).
- **Enquiries:** column add is metadata-only on 5 rows. Insert behaviour is unchanged for everyone, except a forged `user_id` is silently cleared. The deployed `submit-enquiry` function does not send `user_id` unless `LINK_ENQUIRIES_TO_USER=true` is set after approval, so nothing changes until then.
- **Orders:** there is no existing orders table, so no existing orders exist to affect.
- **Storage:** not touched by migration 003 (migration 004 adds a private bucket; separate approval).
- **Website:** the live (`main`) site does not read any new table, so it behaves exactly as before. The new-structure branch reads the new tables, falling back to a built-in list if they are absent.
- **Locks:** adding a nullable column takes a brief lock on a 5-row table; negligible.
- **Idempotency:** tables/indexes use `if not exists`; the `create policy` / `create trigger` lines do not, so a half-applied run is protected by the surrounding transaction (all or nothing). Re-running requires the rollback first (tested).

## 6. Database test results (scratch PostgreSQL, never production)

Migration 003: **33/33 PASS**: RLS isolation (anon / customer A / customer B / studio), token tables blocked, anon has no write privilege on orders/services, price and status check constraints, `user_id` spoofing guard (customer, anonymous, server), exact-state rollback, data kept after rollback, re-apply after rollback, no forbidden characters in live SQL.
Migration 004 (applied on top of 003): **37/37 PASS** (including its own rollback and re-apply).

## 7. Canva Edge Function review (`supabase/functions/canva`)

**OAuth:** authorization-code flow with PKCE (code challenge from a 48-byte random verifier); `state` is 32 random bytes, stored only as a SHA-256 hash, bound to the signed-in user, single use (deleted on read), 10-minute expiry, expired rows purged on each new start. Redirect URI comes from a server secret, not from the browser. Scopes are the minimum for the features: profile:read, design:meta:read, design:content:read, design:content:write.
**Tokens:** access and refresh tokens are AES-256-GCM encrypted with a random IV before storage; the key (32 bytes) lives only in an Edge Function secret; tokens are never sent to the browser (tested: no response contains them). Refresh rotates the refresh token. Disconnect attempts revocation at Canva and always deletes the local copy.
**Access control:** JWT required (`verify_jwt = true` plus an in-function `auth.getUser` check); every query is scoped to the caller's id; an admin-only action checks `admin_profiles`; browser origins must be on an allow-list; CORS is not wildcard.
**Findings fixed in this review:** (a) browser-supplied export URLs were stored and later shown to staff as links (phishing risk): now the export link is saved only from Canva's own response on the caller's own saved design (2 new tests); (b) a Deno 2 type error in the AES key import (`deno check` now passes for canva, payments and submit-enquiry); (c) unbounded growth of the OAuth state table: now purged on start.
**Open items (cannot be closed without real Canva):** the endpoint paths, `code_challenge_method` spelling (`s256`), token endpoint auth style, and revoke endpoint are marked VERIFY in `CANVA_INTEGRATION_PLAN.md`; no per-user rate limit on `start` (Supabase's platform limits apply); no key-rotation procedure (a new key invalidates stored tokens and customers reconnect); errors are not yet written to `integration_logs`.
**Required secrets (names only):** `CANVA_CLIENT_ID`, `CANVA_CLIENT_SECRET`, `CANVA_REDIRECT_URI`, `CANVA_TOKEN_KEY`; optional `ALLOWED_ORIGINS`; Supabase injects `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`.

## 8. Canva function test results

- Unit tests with a fake Canva and in-memory store: **18/18 PASS** (PKCE vector, state rules, encrypted storage, refresh and rotation, error mapping, customer isolation, disconnect, export, export-link provenance, no-secret-in-response, admin gate).
- Real entrypoint (`index.ts`) run locally under Deno against a mock Supabase (`tests/local_smoke.sh`): **9/9 PASS** (401 without/with bad token, status 200, foreign origin 403, start returns an authorize URL, customer 403 / admin 200 on admin-status, unknown state 400, GET 405).
- **Deployment to a development or preview environment: NOT POSSIBLE right now.** There is only one Supabase project (production, `qpexxmnkdcfgsfonjilz`) and no development branch. Deploying there is a production change, and creating a Supabase branch or second project may incur cost. Needed from you: either approve creating a dev branch/project, or approve deploying the function to production after review. The Vercel preview deploys the website only; it has no Canva credentials, so the Canva panel correctly shows "setup pending".
- **Not tested at all:** a real Canva sign-in, token exchange, design creation or export.

## 9. Existing feature compatibility

| Feature | Effect of migration 003 | Effect of the new-structure branch (not live) |
|---|---|---|
| Enquiry submission | None | Same function; new quote form uses it |
| Admin enquiries | None | Unchanged |
| Print products / categories / settings | None | Unchanged |
| Portfolio | New nullable-safe column only | Filters + preview added |
| Customer accounts | None | Dashboard tabs added |
| Old design editor / video studio | None | Removed on the branch; **still live on `main`** |
| Design records (`design_projects`, assets, templates) | None | Kept, shown read-only |
| Share links `/enquiry/<token>`, `/preview/<token>` | None | Kept |

## 10. Production deployment plan (every step needs your separate approval)

1. Approve; take a Supabase backup (dashboard).
2. Apply migration 003 (SQL editor or CLI); run the scratch post-checks: counts of enquiries/portfolio unchanged; `select` on the 6 new tables.
3. Run the Supabase security advisor; confirm no new warning.
4. Merge the branch to `main`; Vercel deploys. (Until step 4 the live site is unchanged.)
5. In Admin > Services press "Add the standard services"; set real prices.
6. Set `LINK_ENQUIRIES_TO_USER=true`; redeploy `submit-enquiry`.
7. Later, separately: migration 004; Canva secrets and function deploy; payments.
**Rollback:** run the rollback script (section 3) after exporting any new-table rows; revert the merge on `main`; Vercel can also roll back to the previous deployment instantly.

## 11. Risks and remaining requirements

- Real Canva behaviour is unverified; first real test must use a test Canva account.
- Scratch tests run on PostgreSQL 16; production is 17.12.
- Merging replaces the live editors; any customer who uses them will see Services instead.
- Public enquiry INSERT stays open by design (the function throttles; direct REST inserts are not throttled): consider tightening after the function is the only path.
- Needed from you: approvals above, a decision on a dev Supabase branch/project, Canva developer app + secrets, real prices and portfolio images.

---

## Live release record (13 Dec 2026)

Applied on the live project after the owner's explicit approval:

| Item | Result |
|---|---|
| Migration 003 | Applied and verified (enquiries unchanged: 5 rows, same hash). |
| Migration 004 | Applied and verified (6 notification templates, all disabled; private bucket `customer-uploads`). |
| Edge Function `submit-enquiry` | Version 2 live. Enquiry-to-account linking stays off until the secret `LINK_ENQUIRIES_TO_USER=true` is added in the Supabase dashboard. |
| Edge Function `canva` | Version 1 live (JWT required). Inactive until the four Canva secrets are added. |
| Merge to `main` | Done (commit 026ac17); Vercel production deployment Ready. |
| Service catalogue | Seeded: 7 categories, 88 services, no prices (all show "Request a quote"). |

Still NOT done / not approved: payments (Razorpay), WhatsApp or email sending, notification templates (all disabled), Canva developer app and secrets, leaked-password protection, backup confirmation.
Owner actions: add secrets in Supabase (Edge Functions, Secrets); set real prices in Admin, Services.

### Update 14 Dec 2026
- Migration 005 applied live after owner approval (tables `reviews`, `design_templates`, view `review_summary`, 7 policies, moderation trigger). Existing data unchanged (5 enquiries, 88 services, 7 categories). Two follow-up revokes: extra anon table privileges on `design_templates`, and API execute on the trigger function `log_order_status()` (trigger confirmed still logging).
- Site upgrade merged to `main`: languages (English, Hindi, Marathi, Gujarati), entry login gate, 3D home, business solutions, reviews and ratings, admin reviews/templates, new typography (Instrument Sans with Devanagari and Gujarati fallbacks).
- Still owner actions: secret LINK_ENQUIRIES_TO_USER=true, prices, Canva app and secrets, leaked-password protection, backup check. Still off: payments, WhatsApp/email sending.

### Update 16 Dec 2026 (security hardening and Canva)
- Migration 006 (security hardening) applied live after owner approval: explicit table grants for the newer tables, removed truncate/references/trigger from API roles, anon can no longer read or insert `enquiries` directly (enquiries go through the `submit-enquiry` function), design-draft saving needs sign-in, internal trigger functions no longer callable from the API. Rollback file `20261216_006_security_hardening_rollback.sql` restores the exact earlier permissions. Existing data unchanged.
- Migration 007 applied live: `service_role` table grants (needed by the `canva` function). Rollback file included.
- Edge Function `canva`: version 13 live (lenient token-key handling). Canva account connected by the owner.
- One-tap "Design it in Canva" on service pages; Canva Return button leads to `/canva/done`, which opens WhatsApp (918435307499) after 3 seconds. Saved designs also have a "Send on WhatsApp" button. Not yet tested against real Canva (test container cannot reach canva.com).
- New folder `canva-app/`: Canva editor side panel with a "Send my design on WhatsApp" button. Built and unit-tested here; the owner must upload it in the Canva Developer Portal (see `canva-app/README.md`). Public use needs Canva review.
- Still owner actions: leaked-password protection (Supabase Auth), real prices, backup check, Canva portal upload. Still off: payments, real WhatsApp/email sending.

### Payments (Razorpay), prepared 16 Dec 2026, NOT deployed and NOT active
- Code: `payments` function adds `create-order` (amount read on the server from the customer's approved quotation, never from the browser) and `verify-payment`; payment becomes paid only from the signed webhook. Customer side: Pay button on `/canva/done`, then WhatsApp opens with a paid message.
- Needs from the owner before it can work: a Razorpay account (start in test mode), secrets `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` entered in Supabase, webhook URL set in Razorpay, and quotations with real amounts linked to an order.
- Still needs separate approval: deploying the function (verify_jwt off, as the webhook cannot send a JWT), merging this branch to main.
