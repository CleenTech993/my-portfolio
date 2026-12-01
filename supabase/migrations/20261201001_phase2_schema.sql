create extension if not exists pgcrypto;

do $$ begin
  create type public.publish_status as enum ('draft', 'published', 'archived');
exception
  when duplicate_object then null;
end $$;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create table if not exists public.app_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'admin' check (role in ('owner', 'admin')),
  created_at timestamptz not null default now()
);

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.app_admins
    where user_id = auth.uid()
  );
$$;

revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to authenticated;

create table if not exists public.profiles (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  professional_title text not null,
  biography text,
  introduction text,
  profile_image_url text,
  location text,
  email text,
  phone text,
  availability_status text not null default 'Available',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.site_settings (
  id uuid primary key default gen_random_uuid(),
  website_name text not null default 'Clinton Ochieng',
  website_logo_url text,
  primary_color text default '#2563EB',
  contact_email text,
  footer_content text,
  copyright_text text,
  default_meta_title text,
  default_meta_description text,
  default_og_image_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.homepage_sections (
  id uuid primary key default gen_random_uuid(),
  section_key text not null unique,
  title text,
  subtitle text,
  content jsonb not null default '{}'::jsonb,
  is_visible boolean not null default true,
  display_order integer not null default 0,
  status publish_status not null default 'draft',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  slug text not null unique,
  short_description text,
  full_description text,
  category text,
  main_image_url text,
  technologies text[] not null default '{}',
  github_url text,
  live_url text,
  is_featured boolean not null default false,
  display_order integer not null default 0,
  status publish_status not null default 'draft',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.project_images (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  image_url text not null,
  alt_text text,
  display_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.experiences (
  id uuid primary key default gen_random_uuid(),
  organization text not null,
  position text not null,
  location text,
  start_date date,
  end_date date,
  is_current boolean not null default false,
  responsibilities text[] not null default '{}',
  achievements text[] not null default '{}',
  display_order integer not null default 0,
  status publish_status not null default 'draft',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint experience_dates_check check (end_date is null or start_date is null or end_date >= start_date)
);

create table if not exists public.skill_categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  display_order integer not null default 0,
  status publish_status not null default 'published',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.skills (
  id uuid primary key default gen_random_uuid(),
  category_id uuid references public.skill_categories(id) on delete set null,
  name text not null,
  description text,
  is_featured boolean not null default false,
  display_order integer not null default 0,
  status publish_status not null default 'draft',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.education (
  id uuid primary key default gen_random_uuid(),
  institution text not null,
  qualification text not null,
  field_of_study text,
  location text,
  start_date date,
  end_date date,
  is_current boolean not null default false,
  description text,
  display_order integer not null default 0,
  status publish_status not null default 'draft',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.certifications (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  issuing_organization text not null,
  issue_date date,
  expiration_date date,
  credential_id text,
  credential_url text,
  file_url text,
  is_featured boolean not null default false,
  display_order integer not null default 0,
  status publish_status not null default 'draft',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.achievements (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text,
  organization text,
  achievement_date date,
  file_url text,
  is_featured boolean not null default false,
  display_order integer not null default 0,
  status publish_status not null default 'draft',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.social_links (
  id uuid primary key default gen_random_uuid(),
  platform text not null,
  url text not null,
  is_visible boolean not null default true,
  display_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint social_links_unique_platform unique (platform)
);

create table if not exists public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  email text not null,
  subject text,
  message text not null,
  is_read boolean not null default false,
  is_archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.media_assets (
  id uuid primary key default gen_random_uuid(),
  file_name text not null,
  storage_path text not null,
  bucket_name text not null,
  mime_type text,
  file_size bigint,
  alt_text text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.admin_activity_logs (
  id uuid primary key default gen_random_uuid(),
  admin_user_id uuid references auth.users(id) on delete set null,
  action text not null,
  entity_type text,
  entity_id uuid,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.visitor_events (
  id uuid primary key default gen_random_uuid(),
  event_type text not null,
  page_path text,
  project_slug text,
  referral_source text,
  session_key text,
  created_at timestamptz not null default now()
);

create table if not exists public.resume_versions (
  id uuid primary key default gen_random_uuid(),
  file_name text not null,
  storage_path text not null,
  file_size bigint,
  is_published boolean not null default false,
  is_visible boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists projects_status_featured_order_idx on public.projects(status, is_featured, display_order);
create index if not exists projects_slug_idx on public.projects(slug);
create index if not exists experiences_status_order_idx on public.experiences(status, display_order);
create index if not exists skills_category_status_order_idx on public.skills(category_id, status, display_order);
create index if not exists certifications_status_featured_order_idx on public.certifications(status, is_featured, display_order);
create index if not exists achievements_status_featured_order_idx on public.achievements(status, is_featured, display_order);
create index if not exists contact_messages_created_idx on public.contact_messages(created_at desc);
create index if not exists visitor_events_created_idx on public.visitor_events(created_at desc);
create index if not exists resume_published_idx on public.resume_versions(is_published, created_at desc);

do $$ declare
  table_name text;
begin
  foreach table_name in array array[
    'profiles','site_settings','homepage_sections','projects','project_images',
    'experiences','skill_categories','skills','education','certifications',
    'achievements','social_links','contact_messages','media_assets',
    'admin_activity_logs','visitor_events','resume_versions'
  ] loop
    execute format('alter table public.%I enable row level security', table_name);
  end loop;
end $$;
