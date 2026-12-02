create or replace function public.capture_content_revision()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'Administrator access required';
  end if;

  insert into public.content_revisions (table_name, record_id, revision_data, created_by)
  values (tg_table_name, old.id, to_jsonb(old), auth.uid());

  if tg_op = 'DELETE' then
    return old;
  end if;

  return new;
end;
$$;
