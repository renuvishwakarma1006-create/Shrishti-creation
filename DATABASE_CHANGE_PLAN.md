# DATABASE CHANGE PLAN

Nothing here has been applied to the live Supabase project. Both migrations are additive, have a rollback script, and were run on a scratch PostgreSQL 16 with role simulation. Live SQL files contain no backslash, tilde or star characters (checked by the test runners).

## Existing tables reused (unchanged)
`categories`, `products`, `templates`, `design_projects`, `design_assets`, `enquiries`, `admin_profiles`, `website_settings`, `portfolio_items`; helper functions `is_studio_user()`, `touch_updated_at()`. Existing data is not modified.

## Migration 003: `20261214_003_services_canva.sql` (+ `_rollback.sql`)
New: `service_categories`, `services` (with `delivery_note`, `canva_spec`), `orders` (nine statuses), `canva_oauth_states`, `canva_connections`, `canva_designs`. Altered additively: `enquiries.user_id` (nullable), `portfolio_items.description`. Public read of active services; studio write; customers read only their own orders, designs and enquiries; Canva token tables are fully revoked from browser roles.
Scratch test: 25/25 pass (RLS isolation, tokens blocked, price check, existing data kept, rollback, re-apply).

## Migration 004: `20261214_004_quotations_notifications_payments.sql` (+ rollback)
New: `quotations` (computed total), `order_items`, `order_status_history` (written by trigger), `notification_templates` (6 seeded, all disabled), `notification_outbox` (queue only), `payments`, `payment_events`, `integration_logs`, `customer_files`; function `respond_to_quotation(uuid, boolean)` (SECURITY DEFINER; ownership and state checked); private storage bucket `customer-uploads` (15 MB, JPG/PNG/WebP/PDF) with per-user-folder policies.
Security properties tested: customers see only their own non-draft quotations, items, history, payments and files; cannot edit quotations or create payments; cannot approve another customer's or a draft quotation; cannot answer twice; payment events, outbox, logs and templates are studio-only; oversize and wrong-type files are rejected; storage writes are limited to the user's own folder; rollback and re-apply work.
Scratch test: 37/37 pass.

## Not changed
`design_projects` and templates stay for history. No live security policy is altered; new tables get their own policies.

## Order of application (after approval)
1. Back up (Supabase dashboard). 2. Apply 003. 3. Apply 004. 4. In Admin > Services press "Add the standard services". 5. Set function secret `LINK_ENQUIRIES_TO_USER=true`. 6. Run the Supabase security advisor.

Known gap: the `customer-uploads` bucket policy block runs only where the storage schema exists (it does on Supabase); the bucket creation itself is verified only against a stub.
