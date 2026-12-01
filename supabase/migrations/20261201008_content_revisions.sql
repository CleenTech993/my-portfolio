create table if not exists public.content_revisions (
  id uuid primary key default gen_random_uuid(),
  table_name text not null,
  record_id uuid not null,
  revision_data jsonb not null,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists content_revisions_record_created_idx
  on public.content_revisions(table_name, record_id, created_at desc);
create index if not exists content_revisions_created_idx
  on public.content_revisions(created_at desc);

alter table public.content_revisions enable row level security;

create policy content_revisions_admin_read on public.content_revisions
for select to authenticated
using (public.is_admin());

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

  return old;
end;
$$;

do $$ declare
  table_name text;
begin
  foreach table_name in array array[
    'profiles','site_settings','homepage_sections','projects','experiences',
    'project_images','skill_categories','skills','education','certifications',
    'achievements','social_links'
  ] loop
    execute format('drop trigger if exists capture_content_revision on public.%I', table_name);
    execute format(
      'create trigger capture_content_revision before update or delete on public.%I for each row execute function public.capture_content_revision()',
      table_name
    );
  end loop;
end $$;

create or replace function public.restore_content_revision(revision_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  revision public.content_revisions%rowtype;
  update_columns text;
begin
  if not public.is_admin() then
    raise exception 'Administrator access required';
  end if;

  select * into revision
  from public.content_revisions
  where id = revision_id;

  if not found then
    raise exception 'Revision not found';
  end if;

  if revision.table_name not in (
    'profiles','site_settings','homepage_sections','projects','experiences',
    'project_images','skill_categories','skills','education','certifications',
    'achievements','social_links'
  ) then
    raise exception 'Unsupported revision content type';
  end if;

  select string_agg(format('%I = EXCLUDED.%I', column_name, column_name), ', ' order by ordinal_position)
  into update_columns
  from information_schema.columns
  where table_schema = 'public'
    and table_name = revision.table_name
    and column_name not in ('id', 'created_at', 'updated_at');

  execute format(
    'insert into public.%I select * from jsonb_populate_record(null::public.%I, $1) on conflict (id) do update set %s',
    revision.table_name,
    revision.table_name,
    update_columns
  ) using revision.revision_data;
end;
$$;

revoke all on function public.restore_content_revision(uuid) from public;
grant execute on function public.restore_content_revision(uuid) to authenticated;
