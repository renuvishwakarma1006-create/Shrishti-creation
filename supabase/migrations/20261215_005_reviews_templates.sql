-- Migration 005 (PREPARED, NOT APPLIED): customer reviews with moderation, and categorised design templates.
-- Additive only. Rollback: 20261215_005_reviews_templates_rollback.sql
begin;

create table if not exists public.reviews (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references auth.users (id) on delete cascade,
  target_type  text not null check (target_type in ('studio', 'service', 'portfolio', 'business')),
  target_id    text not null default '' check (char_length(target_id) <= 120),
  rating       smallint not null check (rating between 1 and 5),
  title        text not null default '' check (char_length(title) <= 120),
  body         text not null default '' check (char_length(body) <= 1500),
  display_name text not null default 'Customer' check (char_length(display_name) <= 60),
  status       text not null default 'pending' check (status in ('pending', 'approved', 'hidden')),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (user_id, target_type, target_id)
);
create index if not exists reviews_target_idx on public.reviews (target_type, target_id, status);

create table if not exists public.design_templates (
  id           text primary key,
  title        text not null check (char_length(title) between 1 and 160),
  category_id  text not null default '',
  business_id  text not null default '',
  description  text not null default '' check (char_length(description) <= 600),
  image        text not null default '',
  canva_url    text not null default '' check (canva_url = '' or (canva_url like 'https://%' and position(' ' in canva_url) = 0)),
  status       text not null default 'active' check (status in ('active', 'inactive')),
  sort_order   integer not null default 0,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index if not exists design_templates_cat_idx on public.design_templates (category_id, business_id);

-- A customer can only ever file a pending review under their own id. Only studio users (or the service role) can change status.
create or replace function public.reviews_guard() returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  if public.is_studio_user() or coalesce(auth.role(), '') = 'service_role' then
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.status := 'pending';
  else
    new.user_id := old.user_id;
    new.target_type := old.target_type;
    new.target_id := old.target_id;
    new.status := 'pending';
  end if;
  new.updated_at := now();
  return new;
end $$;
create trigger reviews_guard before insert or update on public.reviews for each row execute function public.reviews_guard();
create trigger design_templates_touch before update on public.design_templates for each row execute function public.touch_updated_at();

alter table public.reviews enable row level security;
alter table public.design_templates enable row level security;

create policy reviews_read on public.reviews for select to anon, authenticated using (status = 'approved' or user_id = auth.uid() or public.is_studio_user());
create policy reviews_insert on public.reviews for insert to authenticated with check (user_id = auth.uid());
create policy reviews_update_own on public.reviews for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy reviews_update_studio on public.reviews for update to authenticated using (public.is_studio_user()) with check (public.is_studio_user());
create policy reviews_delete on public.reviews for delete to authenticated using (user_id = auth.uid() or public.is_studio_user());
create policy design_templates_read on public.design_templates for select to anon, authenticated using (status = 'active' or public.is_studio_user());
create policy design_templates_write on public.design_templates for all to authenticated using (public.is_studio_user()) with check (public.is_studio_user());

revoke all on public.reviews from anon;
grant select on public.reviews to anon;
revoke truncate, references, trigger on public.reviews from anon, authenticated;
revoke insert, update, delete, truncate on public.design_templates from anon;

-- Public rating totals. security_invoker means the caller's row level security still applies, so only approved reviews are counted.
create or replace view public.review_summary with (security_invoker = true) as
  select target_type, target_id, count(id)::integer as review_count, round(avg(rating)::numeric, 2) as average_rating
  from public.reviews where status = 'approved' group by target_type, target_id;
grant select on public.review_summary to anon, authenticated;

commit;
