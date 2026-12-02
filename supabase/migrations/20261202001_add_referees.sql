create table if not exists public.referees (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  professional_title text,
  organization text,
  relationship text,
  email text,
  phone text,
  display_order integer not null default 0,
  status public.publish_status not null default 'draft',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists referees_status_order_idx
  on public.referees(status, display_order, created_at);

alter table public.referees enable row level security;

drop policy if exists referees_public_read on public.referees;
create policy referees_public_read on public.referees
for select to anon, authenticated
using (status = 'published');

drop policy if exists referees_admin_write on public.referees;
create policy referees_admin_write on public.referees
for all to authenticated
using (public.is_admin())
with check (public.is_admin());

grant select on table public.referees to anon, authenticated;
grant select, insert, update, delete on table public.referees to authenticated;

drop trigger if exists set_updated_at on public.referees;
create trigger set_updated_at
before update on public.referees
for each row execute function public.set_updated_at();

drop trigger if exists capture_content_revision on public.referees;
create trigger capture_content_revision
before update or delete on public.referees
for each row execute function public.capture_content_revision();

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
    'achievements','social_links','referees'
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
