drop policy if exists homepage_public_read on public.homepage_sections;

create policy homepage_public_read on public.homepage_sections
for select to anon, authenticated
using (status = 'published');
