-- Rollback for migration 006: puts permissions back exactly as they were before it ran.
-- Note: undoing part A returns the newer tables to "permission denied" for visitors and signed-in users.

-- E (undo)
revoke all on function public.is_studio_user() from anon, authenticated;
revoke all on function public.enquiries_guard_user_id(), public.reviews_guard(), public.touch_updated_at() from anon, authenticated;
grant execute on function public.is_studio_user(), public.enquiries_guard_user_id(), public.reviews_guard(), public.touch_updated_at() to public;

-- D (undo)
grant execute on function public.save_design_project(uuid, text, text, text, text, jsonb, jsonb, text, text) to anon;

-- C and C2 (undo)
grant select, insert on public.enquiries to anon;
grant insert on public.enquiries to authenticated;

-- B (undo): the exact list that existed before
grant truncate, references, trigger on public.admin_profiles, public.categories, public.enquiries, public.portfolio_items,
  public.product_print_options, public.products, public.review_summary, public.templates, public.website_settings to anon;
grant references, trigger on public.service_categories, public.services to anon;
grant truncate, references, trigger on public.admin_profiles, public.categories, public.design_assets, public.design_projects,
  public.enquiries, public.portfolio_items, public.product_print_options, public.products, public.review_summary,
  public.templates, public.website_settings, public.canva_designs, public.customer_files, public.design_templates,
  public.integration_logs, public.notification_outbox, public.notification_templates, public.order_items,
  public.order_status_history, public.orders, public.payments, public.quotations, public.service_categories,
  public.services to authenticated;

-- A (undo)
revoke select on public.service_categories, public.services, public.design_templates from anon, authenticated;
revoke insert, update, delete on public.service_categories, public.services, public.design_templates from authenticated;
revoke select, insert, update, delete on public.orders, public.order_items, public.quotations, public.notification_templates from authenticated;
revoke select on public.order_status_history, public.payments, public.notification_outbox, public.integration_logs from authenticated;
revoke select, insert, delete on public.customer_files from authenticated;
revoke select, delete on public.canva_designs from authenticated;
revoke select, insert, update, delete on public.reviews from authenticated;
