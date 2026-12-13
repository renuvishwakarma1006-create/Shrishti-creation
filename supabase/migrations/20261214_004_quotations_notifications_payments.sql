-- Migration 004: quotations, order items and status history, notification templates and outbox,
-- payment records (prepared, not active), integration log, customer upload metadata and private bucket policies.
-- PREPARED FOR REVIEW. NOT APPLIED. Requires migration 003. Additive only; nothing existing is changed or dropped.
begin;

create table if not exists public.quotations (
  id                    uuid primary key default gen_random_uuid(),
  enquiry_id            uuid references public.enquiries (id) on delete set null,
  order_id              uuid references public.orders (id) on delete set null,
  user_id               uuid references auth.users (id) on delete set null,
  customer_name         text not null default '',
  service_title         text not null default '',
  base_amount           numeric(10,2) not null check (base_amount >= 0),
  rush_charge           numeric(10,2) not null default 0 check (rush_charge >= 0),
  extra_design_charge   numeric(10,2) not null default 0 check (extra_design_charge >= 0),
  total_amount          numeric(10,2) generated always as (base_amount + rush_charge + extra_design_charge) stored,
  quantity_note         text not null default '',
  notes                 text not null default '',
  status                text not null default 'draft' check (status in ('draft', 'sent', 'approved', 'rejected', 'expired')),
  valid_until           date,
  responded_at          timestamptz,
  created_by            uuid references auth.users (id) on delete set null,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now()
);
create index if not exists quotations_user_idx on public.quotations (user_id);
create index if not exists quotations_order_idx on public.quotations (order_id);

create table if not exists public.order_items (
  id           uuid primary key default gen_random_uuid(),
  order_id     uuid not null references public.orders (id) on delete cascade,
  service_id   text not null default '',
  title        text not null,
  quantity     text not null default '',
  unit_amount  numeric(10,2) check (unit_amount is null or unit_amount >= 0),
  notes        text not null default '',
  created_at   timestamptz not null default now()
);
create index if not exists order_items_order_idx on public.order_items (order_id);

create table if not exists public.order_status_history (
  id          uuid primary key default gen_random_uuid(),
  order_id    uuid not null references public.orders (id) on delete cascade,
  from_status text,
  to_status   text not null,
  changed_by  uuid,
  created_at  timestamptz not null default now()
);
create index if not exists order_status_history_order_idx on public.order_status_history (order_id);

create table if not exists public.notification_templates (
  key        text primary key,
  channel    text not null check (channel in ('email', 'whatsapp')),
  title      text not null,
  body       text not null,
  enabled    boolean not null default false,
  updated_at timestamptz not null default now()
);

-- A queue only. Nothing here sends a message: an n8n workflow (reviewed and activated by the owner) reads pending rows,
-- and WhatsApp rows stay unsent unless the customer consented and official Business credentials exist.
create table if not exists public.notification_outbox (
  id            uuid primary key default gen_random_uuid(),
  template_key  text not null references public.notification_templates (key),
  order_id      uuid references public.orders (id) on delete cascade,
  recipient     text not null default '',
  payload       jsonb not null default '{}'::jsonb,
  customer_consent boolean not null default false,
  status        text not null default 'pending' check (status in ('pending', 'sent', 'failed', 'skipped')),
  created_at    timestamptz not null default now(),
  sent_at       timestamptz
);

create table if not exists public.payments (
  id                  uuid primary key default gen_random_uuid(),
  order_id            uuid not null references public.orders (id) on delete restrict,
  quotation_id        uuid references public.quotations (id) on delete set null,
  provider            text not null default 'razorpay',
  provider_order_id   text not null unique,
  provider_payment_id text unique,
  amount_paise        integer not null check (amount_paise > 0),
  currency            text not null default 'INR',
  status              text not null default 'created' check (status in ('created', 'authorized', 'paid', 'failed', 'refund_pending', 'refunded')),
  refund_status       text not null default 'none' check (refund_status in ('none', 'requested', 'processed', 'failed')),
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

create table if not exists public.payment_events (
  id          uuid primary key default gen_random_uuid(),
  provider    text not null default 'razorpay',
  event_id    text not null unique,
  event_type  text not null,
  payload     jsonb not null default '{}'::jsonb,
  received_at timestamptz not null default now()
);

create table if not exists public.integration_logs (
  id         uuid primary key default gen_random_uuid(),
  source     text not null,
  level      text not null default 'error' check (level in ('info', 'warn', 'error')),
  message    text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.customer_files (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users (id) on delete cascade,
  order_id   uuid references public.orders (id) on delete set null,
  path       text not null unique,
  name       text not null,
  mime_type  text not null check (mime_type in ('image/jpeg', 'image/png', 'image/webp', 'application/pdf')),
  size_bytes integer not null check (size_bytes > 0 and size_bytes <= 15728640),
  created_at timestamptz not null default now()
);
create index if not exists customer_files_user_idx on public.customer_files (user_id);

-- Order status history is written by a trigger so it cannot be skipped or forged by a client.
create or replace function public.log_order_status() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' or new.status is distinct from old.status then
    insert into public.order_status_history (order_id, from_status, to_status, changed_by)
    values (new.id, case when tg_op = 'INSERT' then null else old.status end, new.status, auth.uid());
    insert into public.notification_outbox (template_key, order_id, recipient, payload)
    select t.key, new.id, '', jsonb_build_object('status', new.status, 'service', new.service_title, 'name', new.customer_name)
    from public.notification_templates t where t.key = 'order_status_changed' and t.enabled;
  end if;
  return new;
end $$;
create trigger orders_status_log after insert or update on public.orders for each row execute function public.log_order_status();

-- Customers answer a quotation only through this function: it checks ownership and the current state.
create or replace function public.respond_to_quotation(quotation uuid, accept boolean) returns text language plpgsql security definer set search_path = '' as $$
declare q_status text; q_order uuid; q_valid date; q_total numeric;
begin
  select t.status, t.order_id, t.valid_until, t.total_amount into q_status, q_order, q_valid, q_total
  from public.quotations t where t.id = quotation and t.user_id = auth.uid() for update;
  if not found then raise exception 'quotation not found'; end if;
  if q_status <> 'sent' then raise exception 'quotation is not open for a response'; end if;
  if q_valid is not null and q_valid < current_date then
    update public.quotations set status = 'expired' where id = quotation;
    return 'expired';
  end if;
  update public.quotations set status = case when accept then 'approved' else 'rejected' end, responded_at = now() where id = quotation;
  if accept and q_order is not null then
    update public.orders set status = 'confirmed', amount = q_total
    where id = q_order and status in ('enquiry_received', 'awaiting_quotation', 'awaiting_confirmation');
  end if;
  return case when accept then 'approved' else 'rejected' end;
end $$;
revoke all on function public.respond_to_quotation(uuid, boolean) from public, anon;
grant execute on function public.respond_to_quotation(uuid, boolean) to authenticated;

alter table public.quotations            enable row level security;
alter table public.order_items           enable row level security;
alter table public.order_status_history  enable row level security;
alter table public.notification_templates enable row level security;
alter table public.notification_outbox   enable row level security;
alter table public.payments              enable row level security;
alter table public.payment_events        enable row level security;
alter table public.integration_logs      enable row level security;
alter table public.customer_files        enable row level security;

create policy quotations_read_own on public.quotations for select to authenticated using ((user_id = auth.uid() and status <> 'draft') or public.is_studio_user());
create policy quotations_studio_write on public.quotations for all to authenticated using (public.is_studio_user()) with check (public.is_studio_user());

create policy order_items_read_own on public.order_items for select to authenticated using (public.is_studio_user() or exists (select 1 from public.orders o where o.id = order_id and o.user_id = auth.uid()));
create policy order_items_studio_write on public.order_items for all to authenticated using (public.is_studio_user()) with check (public.is_studio_user());

create policy order_history_read_own on public.order_status_history for select to authenticated using (public.is_studio_user() or exists (select 1 from public.orders o where o.id = order_id and o.user_id = auth.uid()));

create policy notification_templates_studio on public.notification_templates for all to authenticated using (public.is_studio_user()) with check (public.is_studio_user());
create policy notification_outbox_studio_read on public.notification_outbox for select to authenticated using (public.is_studio_user());
create policy integration_logs_studio_read on public.integration_logs for select to authenticated using (public.is_studio_user());

create policy payments_read_own on public.payments for select to authenticated using (public.is_studio_user() or exists (select 1 from public.orders o where o.id = order_id and o.user_id = auth.uid()));

create policy customer_files_read_own on public.customer_files for select to authenticated using (user_id = auth.uid() or public.is_studio_user());
create policy customer_files_insert_own on public.customer_files for insert to authenticated with check (user_id = auth.uid());
create policy customer_files_delete_own on public.customer_files for delete to authenticated using (user_id = auth.uid());

-- Browser roles never write payments, history, outbox or logs, and never see payment events.
revoke all on public.payment_events from anon, authenticated;
revoke all on public.payments, public.order_status_history, public.notification_outbox, public.integration_logs from anon;
revoke insert, update, delete on public.payments, public.order_status_history, public.integration_logs from authenticated;
revoke insert, update, delete on public.notification_outbox from authenticated;
revoke all on public.quotations, public.order_items, public.notification_templates, public.customer_files from anon;

create trigger quotations_touch before update on public.quotations for each row execute function public.touch_updated_at();
create trigger payments_touch before update on public.payments for each row execute function public.touch_updated_at();

insert into public.notification_templates (key, channel, title, body) values
  ('enquiry_received', 'email', 'Enquiry received', 'Hello {{name}}, we received your enquiry for {{service}}. We will send a quotation soon.'),
  ('quotation_sent', 'email', 'Quotation ready', 'Hello {{name}}, your quotation for {{service}} is ready. Please log in to review and approve it.'),
  ('order_status_changed', 'email', 'Order status update', 'Hello {{name}}, your order for {{service}} is now: {{status}}.'),
  ('design_approval_needed', 'email', 'Design awaiting your approval', 'Hello {{name}}, the design for {{service}} is ready for your review.'),
  ('order_completed', 'email', 'Order completed', 'Hello {{name}}, your order for {{service}} is complete. Thank you.'),
  ('order_status_changed_whatsapp', 'whatsapp', 'WhatsApp status update', 'Hello {{name}}, your order for {{service}} is now: {{status}}.')
on conflict (key) do nothing;

-- Private bucket for customer uploads. Only runs where Supabase Storage exists.
do $$
begin
  if to_regclass('storage.buckets') is not null then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values ('customer-uploads', 'customer-uploads', false, 15728640, array['image/jpeg', 'image/png', 'image/webp', 'application/pdf'])
    on conflict (id) do nothing;
    execute 'create policy customer_uploads_insert on storage.objects for insert to authenticated with check (bucket_id = ''customer-uploads'' and (storage.foldername(name))[1] = auth.uid()::text)';
    execute 'create policy customer_uploads_select on storage.objects for select to authenticated using (bucket_id = ''customer-uploads'' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_studio_user()))';
    execute 'create policy customer_uploads_delete on storage.objects for delete to authenticated using (bucket_id = ''customer-uploads'' and (storage.foldername(name))[1] = auth.uid()::text)';
  end if;
end $$;

commit;
