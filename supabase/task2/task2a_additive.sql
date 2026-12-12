-- ============================================================================
-- Task 2A (ADDITIVE ONLY): token-gated access to design_projects.
--
-- Adds two SECURITY DEFINER functions. Changes NO table, policy, grant or
-- bucket, so the current website keeps working unchanged after this runs.
-- Task 2B (task2b_lockdown.sql) is what actually closes the open tables, and
-- must only be applied AFTER the new frontend + `design-preview` Edge Function
-- are live.
--
-- Security model
--  - The share token is the capability. Reads need the token; writes need the
--    project id AND the token to match.
--  - One generic error ("not authorised", 42501) for every failure of the
--    token check — unknown id, wrong token, token already owned by another
--    project — so a guess cannot confirm that a token exists.
--  - Explicit column lists (never `setof design_projects`), so the (large)
--    `document` and any future column cannot leak through the read function.
--  - save_design_project: a NULL argument means "keep the stored value", so a
--    caller that only changes the notes cannot wipe the document.
--  - search_path = '' and fully-qualified names throughout.
--  - Size/shape caps. (SQL cannot rate-limit; see the risk notes.)
--  - The preview image is NOT written here: only the `design-preview` Edge
--    Function (service role) may set preview_data_url.
-- ============================================================================

create or replace function public.get_design_project_by_token(p_token text)
returns table (
  id               uuid,
  share_token      text,
  customer_name    text,
  product_id       text,
  template_id      text,
  preview_data_url text,
  print_selection  jsonb,
  notes            text,
  status           text,
  created_at       timestamptz,
  updated_at       timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.share_token, p.customer_name, p.product_id, p.template_id,
         -- Never return the (up to about 2.3 MB) inline base64 image from the lookup: an inline preview
         -- is reported as the marker 'inline:' and fetched on demand with get_design_preview_by_token.
         -- 'storage:<path>' markers and legacy https links are returned as they are (tiny).
         case when p.preview_data_url like 'data:%' then 'inline:' else p.preview_data_url end,
         p.print_selection, p.notes, p.status,
         p.created_at, p.updated_at
  from public.design_projects p
  where p_token is not null
    and p_token similar to '[A-Za-z0-9_-]{6,80}'
    and p.share_token = p_token
  limit 1;
$$;

-- Legacy previews stored inline as a data: URL. Returns NULL for any other kind of preview, so it
-- can only ever hand out an image the project already holds inline.
create or replace function public.get_design_preview_by_token(p_token text)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select p.preview_data_url
  from public.design_projects p
  where p_token is not null
    and p_token similar to '[A-Za-z0-9_-]{6,80}'
    and p.share_token = p_token
    and p.preview_data_url like 'data:image/%'
  limit 1;
$$;

create or replace function public.save_design_project(
  p_id              uuid,
  p_token           text,
  p_customer_name   text  default null,
  p_product_id      text  default null,
  p_template_id     text  default null,
  p_document        jsonb default null,
  p_print_selection jsonb default null,
  p_notes           text  default null,
  p_status          text  default null
)
returns table (id uuid, updated_at timestamptz)
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_existing_token text;
begin
  -- Shape checks. These also use the generic error so nothing is revealed.
  if p_id is null or p_token is null or not (p_token similar to '[A-Za-z0-9_-]{6,80}') then
    raise exception 'not authorised' using errcode = '42501';
  end if;

  -- Caps (real data today: name <= 6, notes <= 9 chars, document <= about 12.8 MB).
  if length(p_customer_name) > 200
     or length(p_product_id) > 100
     or length(p_template_id) > 100
     or length(p_notes) > 5000
     or octet_length(p_document::text) > 20971520
     or octet_length(p_print_selection::text) > 50000 then
    raise exception 'design too large' using errcode = '54000';
  end if;
  if p_status is not null and p_status not in ('draft', 'ready') then
    raise exception 'invalid status' using errcode = '22023';
  end if;
  if p_document is not null and jsonb_typeof(p_document) <> 'object' then
    raise exception 'invalid document' using errcode = '22023';
  end if;
  if p_print_selection is not null and jsonb_typeof(p_print_selection) <> 'object' then
    raise exception 'invalid print selection' using errcode = '22023';
  end if;

  select d.share_token into v_existing_token
  from public.design_projects d
  where d.id = p_id
  for update;

  if found then
    -- Update: id AND token must match.
    if v_existing_token is distinct from p_token then
      raise exception 'not authorised' using errcode = '42501';
    end if;
    return query
      update public.design_projects d set
        customer_name   = coalesce(p_customer_name,   d.customer_name),
        product_id      = coalesce(p_product_id,      d.product_id),
        template_id     = coalesce(p_template_id,     d.template_id),
        document        = coalesce(p_document,        d.document),
        print_selection = coalesce(p_print_selection, d.print_selection),
        notes           = coalesce(p_notes,           d.notes),
        status          = coalesce(p_status,          d.status),
        updated_at      = now()
      where d.id = p_id
      returning d.id, d.updated_at;
  else
    -- Create. A token (or id) that already belongs to another project looks
    -- exactly like a wrong token.
    -- New projects need a strong token (the editor makes 22+ chars = 128 bits of crypto randomness).
    -- Legacy tokens (6-14 chars) are only ever UPDATED above, never created, so they keep working.
    -- Same generic error as every other token failure.
    if length(p_token) < 22 then
      raise exception 'not authorised' using errcode = '42501';
    end if;
    begin
      return query
        insert into public.design_projects as d
          (id, share_token, customer_name, product_id, template_id,
           document, print_selection, notes, status)
        values
          (p_id, p_token,
           coalesce(p_customer_name, ''), coalesce(p_product_id, ''), coalesce(p_template_id, ''),
           coalesce(p_document, '{}'::jsonb), coalesce(p_print_selection, '{}'::jsonb),
           coalesce(p_notes, ''), coalesce(p_status, 'draft'))
        returning d.id, d.updated_at;
    exception when unique_violation then
      raise exception 'not authorised' using errcode = '42501';
    end;
  end if;
end;
$$;

revoke all on function public.get_design_project_by_token(text) from public;
revoke all on function public.get_design_preview_by_token(text) from public;
revoke all on function public.save_design_project(uuid, text, text, text, text, jsonb, jsonb, text, text) from public;
grant execute on function public.get_design_project_by_token(text) to anon, authenticated;
grant execute on function public.get_design_preview_by_token(text) to anon, authenticated;
grant execute on function public.save_design_project(uuid, text, text, text, text, jsonb, jsonb, text, text) to anon, authenticated;
