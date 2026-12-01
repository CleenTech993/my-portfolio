-- app_admins: only existing administrators may inspect the allowlist.
create policy app_admins_select on public.app_admins
for select to authenticated
using (public.is_admin());

-- Profiles, settings and visible public configuration.
create policy profiles_public_read on public.profiles
for select to anon, authenticated
using (true);
create policy profiles_admin_write on public.profiles
for all to authenticated
using (public.is_admin())
with check (public.is_admin());

create policy site_settings_public_read on public.site_settings
for select to anon, authenticated
using (true);
create policy site_settings_admin_write on public.site_settings
for all to authenticated
using (public.is_admin())
with check (public.is_admin());

create policy homepage_public_read on public.homepage_sections
for select to anon, authenticated
using (status = 'published' and is_visible);
create policy homepage_admin_write on public.homepage_sections
for all to authenticated
using (public.is_admin())
with check (public.is_admin());

-- Published portfolio content.
create policy projects_public_read on public.projects
for select to anon, authenticated
using (status = 'published');
create policy projects_admin_write on public.projects
for all to authenticated
using (public.is_admin())
with check (public.is_admin());

create policy project_images_public_read on public.project_images
for select to anon, authenticated
using (exists (
  select 1 from public.projects p
  where p.id = project_id and p.status = 'published'
));
create policy project_images_admin_write on public.project_images
for all to authenticated
using (public.is_admin())
with check (public.is_admin());

create policy experiences_public_read on public.experiences
for select to anon, authenticated
using (status = 'published');
create policy experiences_admin_write on public.experiences
for all to authenticated
using (public.is_admin())
with check (public.is_admin());

create policy skill_categories_public_read on public.skill_categories
for select to anon, authenticated
using (status = 'published');
create policy skill_categories_admin_write on public.skill_categories
for all to authenticated
using (public.is_admin())
with check (public.is_admin());

create policy skills_public_read on public.skills
for select to anon, authenticated
using (status = 'published');
create policy skills_admin_write on public.skills
for all to authenticated
using (public.is_admin())
with check (public.is_admin());

create policy education_public_read on public.education
for select to anon, authenticated
using (status = 'published');
create policy education_admin_write on public.education
for all to authenticated
using (public.is_admin())
with check (public.is_admin());

create policy certifications_public_read on public.certifications
for select to anon, authenticated
using (status = 'published');
create policy certifications_admin_write on public.certifications
for all to authenticated
using (public.is_admin())
with check (public.is_admin());

create policy achievements_public_read on public.achievements
for select to anon, authenticated
using (status = 'published');
create policy achievements_admin_write on public.achievements
for all to authenticated
using (public.is_admin())
with check (public.is_admin());

create policy social_links_public_read on public.social_links
for select to anon, authenticated
using (is_visible);
create policy social_links_admin_write on public.social_links
for all to authenticated
using (public.is_admin())
with check (public.is_admin());

create policy resume_public_read on public.resume_versions
for select to anon, authenticated
using (is_published and is_visible);
create policy resume_admin_write on public.resume_versions
for all to authenticated
using (public.is_admin())
with check (public.is_admin());

-- Public contact submission only. Reading, updating and deleting remain private.
create policy contact_public_insert on public.contact_messages
for insert to anon, authenticated
with check (
  char_length(trim(full_name)) between 2 and 120
  and char_length(trim(email)) between 3 and 254
  and char_length(trim(message)) between 10 and 5000
);
create policy contact_admin_read_update_delete on public.contact_messages
for all to authenticated
using (public.is_admin())
with check (public.is_admin());

-- Media records and private operational records.
create policy media_admin_only on public.media_assets
for all to authenticated
using (public.is_admin())
with check (public.is_admin());

create policy activity_admin_only on public.admin_activity_logs
for all to authenticated
using (public.is_admin())
with check (public.is_admin());

-- Visitor analytics accept intentionally anonymous, non-identifying events only.
create policy visitor_events_public_insert on public.visitor_events
for insert to anon, authenticated
with check (
  char_length(trim(event_type)) between 1 and 80
  and char_length(coalesce(session_key, '')) <= 128
);
create policy visitor_events_admin_read on public.visitor_events
for select to authenticated
using (public.is_admin());
