insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('profile-media', 'profile-media', true, 5242880,
   array['image/jpeg','image/png','image/webp','image/avif']),
  ('project-media', 'project-media', true, 10485760,
   array['image/jpeg','image/png','image/webp','image/avif']),
  ('certificates', 'certificates', true, 10485760,
   array['image/jpeg','image/png','image/webp','application/pdf']),
  ('documents', 'documents', true, 20971520,
   array['application/pdf','application/msword',
         'application/vnd.openxmlformats-officedocument.wordprocessingml.document']),
  ('private-uploads', 'private-uploads', false, 20971520, null)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Public buckets expose objects only to intended anonymous readers.
create policy public_profile_media_read on storage.objects
for select to anon, authenticated
using (bucket_id = 'profile-media');

create policy public_project_media_read on storage.objects
for select to anon, authenticated
using (bucket_id = 'project-media');

create policy public_certificate_read on storage.objects
for select to anon, authenticated
using (bucket_id = 'certificates');

create policy public_document_read on storage.objects
for select to anon, authenticated
using (bucket_id = 'documents');

-- Only authenticated administrators may upload, replace or delete all managed media.
create policy profile_media_admin_manage on storage.objects
for all to authenticated
using (bucket_id = 'profile-media' and public.is_admin())
with check (bucket_id = 'profile-media' and public.is_admin());

create policy project_media_admin_manage on storage.objects
for all to authenticated
using (bucket_id = 'project-media' and public.is_admin())
with check (bucket_id = 'project-media' and public.is_admin());

create policy certificate_media_admin_manage on storage.objects
for all to authenticated
using (bucket_id = 'certificates' and public.is_admin())
with check (bucket_id = 'certificates' and public.is_admin());

create policy document_media_admin_manage on storage.objects
for all to authenticated
using (bucket_id = 'documents' and public.is_admin())
with check (bucket_id = 'documents' and public.is_admin());

create policy private_upload_admin_manage on storage.objects
for all to authenticated
using (bucket_id = 'private-uploads' and public.is_admin())
with check (bucket_id = 'private-uploads' and public.is_admin());
