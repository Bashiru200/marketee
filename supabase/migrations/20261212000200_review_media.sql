insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'review-media', 'review-media', true, 20971520,
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'video/mp4', 'video/webm', 'video/quicktime']
);

create policy "Review authors upload media"
on storage.objects for insert to authenticated
with check (bucket_id = 'review-media' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "Review authors read their upload metadata"
on storage.objects for select to authenticated
using (bucket_id = 'review-media' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "Review authors delete their media"
on storage.objects for delete to authenticated
using (bucket_id = 'review-media' and (storage.foldername(name))[1] = (select auth.uid())::text);

alter table public.product_reviews
  add column if not exists images text[] not null default '{}';
