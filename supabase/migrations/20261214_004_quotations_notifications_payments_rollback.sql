-- Rollback for migration 004. Drops ONLY objects that migration 004 created.
-- WARNING: deletes quotations, payments, notification queue, upload metadata and status history. Export first.
-- Uploaded files in the customer-uploads bucket are NOT deleted by this script.
begin;
drop policy if exists customer_uploads_insert on storage.objects;
drop policy if exists customer_uploads_select on storage.objects;
drop policy if exists customer_uploads_delete on storage.objects;
drop trigger if exists orders_status_log on public.orders;
drop function if exists public.log_order_status();
drop function if exists public.respond_to_quotation(uuid, boolean);
drop table if exists public.customer_files;
drop table if exists public.integration_logs;
drop table if exists public.payment_events;
drop table if exists public.payments;
drop table if exists public.notification_outbox;
drop table if exists public.notification_templates;
drop table if exists public.order_status_history;
drop table if exists public.order_items;
drop table if exists public.quotations;
commit;
