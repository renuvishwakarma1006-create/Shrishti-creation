-- Migration 008: pay an approved quotation without a customer account.
-- Adds a private payment link per quotation. Only a hash of the link secret is stored, and only the studio can create a link.
-- Additive only: no data is deleted or rewritten. Rollback file: 20261218_008_quote_links_rollback.sql
alter table public.quotations add column if not exists access_token_hash text;
alter table public.quotations add column if not exists accepted_at timestamptz;
create unique index if not exists quotations_access_token_idx on public.quotations (access_token_hash) where access_token_hash is not null;

create or replace function public.issue_quote_link(p_quotation_id uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_token text;
begin
  if not public.is_studio_user() then
    raise exception 'not allowed';
  end if;
  if not exists (select 1 from public.quotations where id = p_quotation_id and order_id is not null and status in ('draft', 'sent', 'approved')) then
    raise exception 'this quotation needs an order and cannot be expired or rejected';
  end if;
  v_token := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  update public.quotations
     set access_token_hash = encode(sha256(convert_to(v_token, 'UTF8')), 'hex'),
         status = case when status = 'draft' then 'sent' else status end
   where id = p_quotation_id;
  return v_token;
end;
$$;
revoke all on function public.issue_quote_link(uuid) from public, anon;
grant execute on function public.issue_quote_link(uuid) to authenticated;
