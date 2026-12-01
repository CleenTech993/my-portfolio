grant select on table
  public.profiles,
  public.site_settings,
  public.homepage_sections,
  public.projects,
  public.project_images,
  public.experiences,
  public.skill_categories,
  public.skills,
  public.education,
  public.certifications,
  public.achievements,
  public.social_links,
  public.resume_versions
to anon, authenticated;

grant insert on table public.contact_messages, public.visitor_events to anon, authenticated;
grant select, update, delete on table public.contact_messages to authenticated;
grant select on table public.app_admins, public.content_revisions to authenticated;

grant select, insert, update, delete on table
  public.profiles,
  public.site_settings,
  public.homepage_sections,
  public.projects,
  public.project_images,
  public.experiences,
  public.skill_categories,
  public.skills,
  public.education,
  public.certifications,
  public.achievements,
  public.social_links,
  public.media_assets,
  public.admin_activity_logs,
  public.resume_versions
to authenticated;

grant select on table public.visitor_events to authenticated;
