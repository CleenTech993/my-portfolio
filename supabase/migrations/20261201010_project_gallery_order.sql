create or replace function public.reorder_project_images(
  p_project_id uuid,
  p_image_ids uuid[]
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  current_count integer;
begin
  if not public.is_admin() then
    raise exception 'Administrator access required';
  end if;

  select count(*) into current_count
  from public.project_images
  where project_id = p_project_id;

  if coalesce(cardinality(p_image_ids), 0) <> current_count
    or (select count(distinct image_id) from unnest(p_image_ids) as requested(image_id)) <> current_count
    or exists (
      select 1
      from unnest(p_image_ids) as requested(image_id)
      where not exists (
        select 1
        from public.project_images image
        where image.id = requested.image_id
          and image.project_id = p_project_id
      )
    )
  then
    raise exception 'The supplied image order does not match this project gallery';
  end if;

  update public.project_images image
  set display_order = (requested.position - 1)::integer
  from unnest(p_image_ids) with ordinality as requested(image_id, position)
  where image.id = requested.image_id
    and image.project_id = p_project_id;
end;
$$;

revoke all on function public.reorder_project_images(uuid, uuid[]) from public;
grant execute on function public.reorder_project_images(uuid, uuid[]) to authenticated;
