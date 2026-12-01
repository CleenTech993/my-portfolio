-- Allow privileged SQL/migration sessions (where auth.uid() is null) to update
-- revision-tracked tables while keeping API access restricted to admins.
create or replace function public.capture_content_revision()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if session_user not in ('postgres', 'supabase_admin') and not public.is_admin() then
    raise exception 'Administrator access required';
  end if;

  insert into public.content_revisions (table_name, record_id, revision_data, created_by)
  values (tg_table_name, old.id, to_jsonb(old), auth.uid());

  return old;
end;
$$;

-- Seed or enrich the homepage hero section with structured typewriter settings.
insert into public.homepage_sections (
  section_key,
  title,
  subtitle,
  content,
  is_visible,
  display_order,
  status
)
values (
  'hero',
  'Clinton Ochieng.',
  'I create practical digital solutions, support resilient ICT infrastructure, and help people use technology with confidence.',
  jsonb_build_object(
    'greeting', 'Hello, I''m',
    'owner_name', 'Clinton Ochieng.',
    'prefix', 'I''m a',
    'intro_paragraph', 'I create practical digital solutions, support resilient ICT infrastructure, and help people use technology with confidence.',
    'phrases', jsonb_build_array(
      'Software Developer',
      'ICT & Network Specialist',
      'AI Data Annotation Specialist',
      'Digital Skills Trainer',
      'Technology Enthusiast'
    ),
    'typing_enabled', true,
    'typing_speed_ms', 75,
    'deleting_speed_ms', 42,
    'pause_duration_ms', 1800
  ),
  true,
  0,
  'published'
)
on conflict (section_key) do update
set
  content = case
    when jsonb_typeof(public.homepage_sections.content -> 'phrases') = 'array'
      then public.homepage_sections.content
    else excluded.content || public.homepage_sections.content
  end;
