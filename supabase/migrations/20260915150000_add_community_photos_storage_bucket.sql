begin;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'community-photos',
  'community-photos',
  true,
  5242880, -- 5 MiB
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do nothing;

-- Naming convention: community-photos/{user_id}/{post_id}/{index}.{ext} — the
-- first path segment identifies the owner, so storage.foldername(name)[1]
-- can be compared to auth.uid() to scope writes without a lookup table.

create policy community_photos_public_read
on storage.objects
for select
to public
using (bucket_id = 'community-photos');

create policy community_photos_insert_own
on storage.objects
for insert
to authenticated
with check (
  bucket_id = 'community-photos'
  and (storage.foldername(name))[1] = auth.uid()::text
);

create policy community_photos_update_own
on storage.objects
for update
to authenticated
using (
  bucket_id = 'community-photos'
  and (storage.foldername(name))[1] = auth.uid()::text
)
with check (
  bucket_id = 'community-photos'
  and (storage.foldername(name))[1] = auth.uid()::text
);

create policy community_photos_delete_own
on storage.objects
for delete
to authenticated
using (
  bucket_id = 'community-photos'
  and (storage.foldername(name))[1] = auth.uid()::text
);

commit;
