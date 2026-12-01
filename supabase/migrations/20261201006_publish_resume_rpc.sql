create or replace function public.publish_resume(version_id uuid, should_publish boolean default true)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'Administrator access required';
  end if;

  if not exists (
    select 1 from public.resume_versions
    where id = version_id
  ) then
    raise exception 'Resume version not found';
  end if;

  if should_publish then
    update public.resume_versions
    set is_published = false, is_visible = false
    where is_published and id <> version_id;

    update public.resume_versions
    set is_published = true, is_visible = true
    where id = version_id;
  else
    update public.resume_versions
    set is_published = false, is_visible = false
    where id = version_id;
  end if;
end;
$$;

revoke all on function public.publish_resume(uuid, boolean) from public;
grant execute on function public.publish_resume(uuid, boolean) to authenticated;
