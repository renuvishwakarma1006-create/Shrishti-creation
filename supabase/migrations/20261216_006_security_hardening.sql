-- Migration 006: security hardening (permissions only).
-- Changes who may do what. It does NOT change, delete or move any data, table, policy or function body.
-- Row Level Security (RLS) policies stay exactly as they are and keep deciding which rows each person can see.
-- Reversible with 20261216_006_security_hardening_rollback.sql.

-- A. Give the newer tables the permissions the app needs.
--    (Migrations 003 to 005 assumed Supabase default grants, but this project only gives new tables
--    truncate, references and trigger, so signed-in users got "permission denied".)
grant select on public.service_categories, public.services, public.design_templates to anon, authenticated;
grant insert, update, delete on public.service_categories, public.services, public.design_templates to authenticated;
grant select, insert, update, delete on public.orders, public.order_items, public.quotations, public.notification_templates to authenticated;
grant select on public.order_status_history, public.payments, public.notification_outbox, public.integration_logs to authenticated;
grant select, insert, delete on public.customer_files to authenticated;
grant select, delete on public.canva_designs to authenticated;
grant select, insert, update, delete on public.reviews to authenticated;

-- B. Remove permissions nobody needs. Truncate ignores RLS; references and trigger are for table owners only.
revoke truncate, references, trigger on all tables in schema public from anon, authenticated;

-- C. Enquiries: close the direct-insert side door. The website sends enquiries through the
--    submit-enquiry function, which uses the service key and does the validation and spam check.
revoke select, insert on public.enquiries from anon;

-- C2. Signed-in users cannot insert enquiries directly either; they still read their own (My Enquiries).
revoke insert on public.enquiries from authenticated;

-- D. Signed-out visitors cannot create or edit design drafts. The built-in editor is discontinued.
--    Signed-in users keep access. Share links that only view a design are not affected.
revoke execute on function public.save_design_project(uuid, text, text, text, text, jsonb, jsonb, text, text) from public, anon;

-- E. Tidy function access. Same behaviour for visitors, but listed explicitly.
revoke all on function public.is_studio_user() from public;
grant execute on function public.is_studio_user() to anon, authenticated;
revoke all on function public.enquiries_guard_user_id(), public.reviews_guard(), public.touch_updated_at() from public, anon, authenticated;
