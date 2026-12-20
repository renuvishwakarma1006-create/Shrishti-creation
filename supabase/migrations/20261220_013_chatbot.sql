-- Migration 013: AI shopping assistant (website chat).
-- Additive only: seven new tables (chatbot_*). No existing table, policy or row is changed.
-- Customers never reach these tables directly: the chat Edge Function (service role) reads and writes them
-- after checking the customer's private session token. Studio users (public.is_studio_user()) can read the
-- conversations, take a chat over and edit the assistant's settings from Admin.
-- Rollback file: 20261220_013_chatbot_rollback.sql

create table if not exists public.chatbot_settings (
  id text primary key default 'default' check (id = 'default'),
  enabled boolean not null default false,
  model text not null default 'claude-haiku-5-5' check (model in ('claude-haiku-5-5', 'claude-sonnet-5-5', 'claude-opus-5-5')),
  business_instructions text not null default '' check (char_length(business_instructions) <= 4000),
  max_messages_per_session integer not null default 60 check (max_messages_per_session between 5 and 500),
  daily_token_limit integer not null default 2000000 check (daily_token_limit between 10000 and 100000000),
  updated_at timestamptz not null default now()
);
insert into public.chatbot_settings (id) values ('default') on conflict (id) do nothing;

create table if not exists public.chatbot_knowledge (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 160),
  body text not null default '' check (char_length(body) <= 2000),
  status text not null default 'active' check (status in ('active', 'inactive')),
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.chatbot_sessions (
  id uuid primary key default gen_random_uuid(),
  token_hash text not null unique check (char_length(token_hash) = 64),
  ip_hash text not null default '',
  lang text not null default 'en' check (lang in ('en', 'hi')),
  customer_name text not null default '' check (char_length(customer_name) <= 120),
  customer_phone text not null default '' check (char_length(customer_phone) <= 20),
  status text not null default 'ai' check (status in ('ai', 'human', 'closed')),
  enquiry_id uuid references public.enquiries (id) on delete set null,
  order_id uuid references public.orders (id) on delete set null,
  message_count integer not null default 0,
  created_at timestamptz not null default now(),
  last_active_at timestamptz not null default now()
);
create index if not exists chatbot_sessions_active_idx on public.chatbot_sessions (last_active_at desc);
create index if not exists chatbot_sessions_ip_idx on public.chatbot_sessions (ip_hash, created_at);

create table if not exists public.chatbot_messages (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.chatbot_sessions (id) on delete cascade,
  role text not null check (role in ('user', 'assistant', 'owner')),
  content text not null default '' check (char_length(content) <= 8000),
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists chatbot_messages_session_idx on public.chatbot_messages (session_id, created_at);

create table if not exists public.chatbot_cart_items (
  session_id uuid not null references public.chatbot_sessions (id) on delete cascade,
  service_id text not null references public.services (id) on delete cascade,
  quantity integer not null check (quantity between 1 and 1000),
  added_at timestamptz not null default now(),
  primary key (session_id, service_id)
);

create table if not exists public.chatbot_events (
  id uuid primary key default gen_random_uuid(),
  session_id uuid references public.chatbot_sessions (id) on delete set null,
  type text not null check (char_length(type) <= 60),
  detail jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists chatbot_events_created_idx on public.chatbot_events (created_at);

create table if not exists public.chatbot_usage (
  day date primary key,
  requests integer not null default 0,
  input_tokens bigint not null default 0,
  output_tokens bigint not null default 0
);

alter table public.chatbot_settings enable row level security;
alter table public.chatbot_knowledge enable row level security;
alter table public.chatbot_sessions enable row level security;
alter table public.chatbot_messages enable row level security;
alter table public.chatbot_cart_items enable row level security;
alter table public.chatbot_events enable row level security;
alter table public.chatbot_usage enable row level security;

-- Studio users only. There is deliberately no policy for anonymous visitors.
drop policy if exists chatbot_settings_studio on public.chatbot_settings;
create policy chatbot_settings_studio on public.chatbot_settings for all to authenticated using (public.is_studio_user()) with check (public.is_studio_user());
drop policy if exists chatbot_knowledge_studio on public.chatbot_knowledge;
create policy chatbot_knowledge_studio on public.chatbot_knowledge for all to authenticated using (public.is_studio_user()) with check (public.is_studio_user());
drop policy if exists chatbot_sessions_studio on public.chatbot_sessions;
create policy chatbot_sessions_studio on public.chatbot_sessions for all to authenticated using (public.is_studio_user()) with check (public.is_studio_user());
drop policy if exists chatbot_messages_studio on public.chatbot_messages;
create policy chatbot_messages_studio on public.chatbot_messages for all to authenticated using (public.is_studio_user()) with check (public.is_studio_user());
drop policy if exists chatbot_cart_studio_read on public.chatbot_cart_items;
create policy chatbot_cart_studio_read on public.chatbot_cart_items for select to authenticated using (public.is_studio_user());
drop policy if exists chatbot_events_studio_read on public.chatbot_events;
create policy chatbot_events_studio_read on public.chatbot_events for select to authenticated using (public.is_studio_user());
drop policy if exists chatbot_usage_studio_read on public.chatbot_usage;
create policy chatbot_usage_studio_read on public.chatbot_usage for select to authenticated using (public.is_studio_user());

revoke all on public.chatbot_settings, public.chatbot_knowledge, public.chatbot_sessions, public.chatbot_messages,
  public.chatbot_cart_items, public.chatbot_events, public.chatbot_usage from anon;
grant select, update on public.chatbot_settings to authenticated;
grant select, insert, update, delete on public.chatbot_knowledge to authenticated;
grant select, update on public.chatbot_sessions to authenticated;
grant select, insert on public.chatbot_messages to authenticated;
grant select on public.chatbot_cart_items, public.chatbot_events, public.chatbot_usage to authenticated;
grant select, insert, update, delete on public.chatbot_settings, public.chatbot_knowledge, public.chatbot_sessions,
  public.chatbot_messages, public.chatbot_cart_items, public.chatbot_events, public.chatbot_usage to service_role;
