insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'institution-branding',
  'institution-branding',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'image/svg+xml']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists institution_branding_public_read on storage.objects;
create policy institution_branding_public_read
on storage.objects
for select
to public
using (bucket_id = 'institution-branding');

drop policy if exists institution_branding_global_admin_insert on storage.objects;
create policy institution_branding_global_admin_insert
on storage.objects
for insert
to authenticated
with check (
  bucket_id = 'institution-branding'
  and public.current_role() = 'SUPER_ADMIN_GLOBAL'::"UserRole"
);

drop policy if exists institution_branding_global_admin_update on storage.objects;
create policy institution_branding_global_admin_update
on storage.objects
for update
to authenticated
using (
  bucket_id = 'institution-branding'
  and public.current_role() = 'SUPER_ADMIN_GLOBAL'::"UserRole"
)
with check (
  bucket_id = 'institution-branding'
  and public.current_role() = 'SUPER_ADMIN_GLOBAL'::"UserRole"
);

drop policy if exists institution_branding_global_admin_delete on storage.objects;
create policy institution_branding_global_admin_delete
on storage.objects
for delete
to authenticated
using (
  bucket_id = 'institution-branding'
  and public.current_role() = 'SUPER_ADMIN_GLOBAL'::"UserRole"
);
