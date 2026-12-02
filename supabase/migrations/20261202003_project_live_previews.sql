alter table public.projects
  add column if not exists preview_enabled boolean not null default false,
  add column if not exists preview_url text,
  add column if not exists preview_type text not null default 'disabled',
  add column if not exists preview_height integer not null default 520,
  add column if not exists preview_interaction_enabled boolean not null default true,
  add column if not exists preview_fallback_image text,
  add column if not exists preview_loading_message text,
  add column if not exists preview_external_link text;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'projects_preview_type_check'
      and conrelid = 'public.projects'::regclass
  ) then
    alter table public.projects
      add constraint projects_preview_type_check
      check (preview_type in ('iframe', 'external_link', 'disabled'));
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conname = 'projects_preview_height_check'
      and conrelid = 'public.projects'::regclass
  ) then
    alter table public.projects
      add constraint projects_preview_height_check
      check (preview_height between 280 and 900);
  end if;
end
$$;
