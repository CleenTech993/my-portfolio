alter table public.experiences
  add column if not exists experience_type text not null default 'other';

alter table public.skills
  add column if not exists proficiency_level text;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'experiences_experience_type_check'
      and conrelid = 'public.experiences'::regclass
  ) then
    alter table public.experiences
      add constraint experiences_experience_type_check
      check (experience_type in ('work', 'technical', 'leadership', 'volunteering', 'community', 'other'));
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'skills_proficiency_level_check'
      and conrelid = 'public.skills'::regclass
  ) then
    alter table public.skills
      add constraint skills_proficiency_level_check
      check (proficiency_level is null or proficiency_level in ('learning', 'working', 'advanced'));
  end if;
end
$$;

create table if not exists public.services (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  short_description text not null,
  full_description text,
  display_order integer not null default 0,
  status public.publish_status not null default 'draft',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.testimonials (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  professional_title text,
  organization text,
  quote text not null,
  profile_image_url text,
  display_order integer not null default 0,
  status public.publish_status not null default 'draft',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists services_status_order_idx
  on public.services(status, display_order, created_at);
create index if not exists testimonials_status_order_idx
  on public.testimonials(status, display_order, created_at);

alter table public.services enable row level security;
alter table public.testimonials enable row level security;

drop policy if exists services_public_read on public.services;
create policy services_public_read on public.services
for select to anon, authenticated
using (status = 'published');
drop policy if exists services_admin_write on public.services;
create policy services_admin_write on public.services
for all to authenticated
using (public.is_admin())
with check (public.is_admin());

drop policy if exists testimonials_public_read on public.testimonials;
create policy testimonials_public_read on public.testimonials
for select to anon, authenticated
using (status = 'published');
drop policy if exists testimonials_admin_write on public.testimonials;
create policy testimonials_admin_write on public.testimonials
for all to authenticated
using (public.is_admin())
with check (public.is_admin());

grant select on table public.services, public.testimonials to anon, authenticated;
grant insert, update, delete on table public.services, public.testimonials to authenticated;

drop trigger if exists set_updated_at on public.services;
create trigger set_updated_at
before update on public.services
for each row execute function public.set_updated_at();

drop trigger if exists set_updated_at on public.testimonials;
create trigger set_updated_at
before update on public.testimonials
for each row execute function public.set_updated_at();

drop trigger if exists capture_content_revision on public.services;
create trigger capture_content_revision
before update or delete on public.services
for each row execute function public.capture_content_revision();

drop trigger if exists capture_content_revision on public.testimonials;
create trigger capture_content_revision
before update or delete on public.testimonials
for each row execute function public.capture_content_revision();

update public.content_revisions
set revision_data = revision_data || '{"experience_type":"other"}'::jsonb
where table_name = 'experiences'
  and not (revision_data ? 'experience_type');

update public.content_revisions
set revision_data = revision_data || '{"proficiency_level":null}'::jsonb
where table_name = 'skills'
  and not (revision_data ? 'proficiency_level');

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
    'achievements','social_links','referees','services','testimonials'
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
