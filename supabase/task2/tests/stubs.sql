-- Minimal stand-in for the live Supabase state (open design_projects etc.).
create role anon nologin; create role authenticated nologin;
create schema auth; create schema storage;
create table auth.users(id uuid primary key);
create table public.admin_profiles(id uuid primary key references auth.users(id), email text, role text default 'admin');
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.sub', true),'')::uuid $$;
create function public.is_studio_user() returns boolean language sql stable security definer set search_path='' as
$$ select exists (select 1 from public.admin_profiles a where a.id = auth.uid()) $$;
create function public.touch_updated_at() returns trigger language plpgsql as $$ begin new.updated_at=now(); return new; end $$;
create table public.design_projects(
  id uuid primary key default gen_random_uuid(), share_token text not null unique,
  customer_name text not null default '', product_id text not null default '', template_id text not null default '',
  preview_data_url text not null default '', document jsonb not null default '{}', print_selection jsonb not null default '{}',
  notes text not null default '', status text not null default 'draft' check (status in ('draft','ready')),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create trigger projects_touch before update on public.design_projects for each row execute function public.touch_updated_at();
create table public.design_assets(id uuid primary key default gen_random_uuid(), project_id uuid not null references public.design_projects(id) on delete cascade,
  kind text not null default 'image', label text not null default '', storage_path text not null default '', created_at timestamptz default now());
create table public.enquiries(id uuid primary key default gen_random_uuid(), x text);
create table storage.objects(id uuid primary key default gen_random_uuid(), bucket_id text, name text);
alter table public.design_projects enable row level security; alter table public.design_assets enable row level security;
alter table public.admin_profiles enable row level security; alter table storage.objects enable row level security;
create policy "admin self" on public.admin_profiles for select to authenticated using (id = auth.uid());
create policy "projects read" on public.design_projects for select using (true);
create policy "projects insert" on public.design_projects for insert with check (true);
create policy "projects update" on public.design_projects for update using (true) with check (true);
create policy "assets read" on public.design_assets for select using (true);
create policy "assets insert" on public.design_assets for insert with check (true);
create policy "previews read" on storage.objects for select using (bucket_id='design-previews');
create policy "previews write" on storage.objects for insert with check (bucket_id='design-previews');
create policy "previews update" on storage.objects for update using (bucket_id='design-previews');
create policy "public assets read" on storage.objects for select using (bucket_id='public-assets');
grant usage on schema public, auth, storage to anon, authenticated;
grant select, insert, update on public.design_projects to anon, authenticated;
grant select, insert on public.design_assets to anon, authenticated;
grant select on public.admin_profiles to authenticated;
grant select, insert, update on storage.objects to anon, authenticated;
grant execute on function public.is_studio_user() to anon, authenticated;
-- 21 "existing" projects with legacy-shaped tokens + a big document and a data: preview
insert into public.design_projects(share_token, customer_name, document, preview_data_url, notes)
select to_char(1.7e12::bigint + g*1000000, 'FM999999999999999') ||'-'||substr(md5(g::text),1,5), 'cust'||g,
  jsonb_build_object('objects', jsonb_build_array(jsonb_build_object('blob', repeat('x', 1000))), 'n', g), 'data:image/png;base64,AAAA', 'n'||g
from generate_series(1,21) g;
update public.design_projects set share_token = lower(to_char(g.n,'FM9999999999')) || '-' || substr(md5(g.n::text),1,5)
from (select id, row_number() over (order by created_at, id) n from public.design_projects) g where g.id = public.design_projects.id;
