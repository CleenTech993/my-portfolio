do $$ declare
  table_name text;
begin
  foreach table_name in array array[
    'profiles','site_settings','homepage_sections','projects','experiences',
    'skill_categories','skills','education','certifications','achievements',
    'social_links','contact_messages','media_assets','resume_versions'
  ] loop
    execute format(
      'drop trigger if exists set_updated_at on public.%I',
      table_name
    );
    execute format(
      'create trigger set_updated_at before update on public.%I for each row execute function public.set_updated_at()',
      table_name
    );
  end loop;
end $$;
