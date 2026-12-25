-- Public product artwork only. Run after schema.sql in the Supabase SQL Editor.
begin;
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('variant-photos', 'variant-photos', true, 2097152, array['image/webp','image/png'])
on conflict (id) do nothing;

drop policy if exists "Vstore admin uploads variant photos" on storage.objects;
create policy "Vstore admin uploads variant photos"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'variant-photos'
  and (select public.is_admin())
  and name ~ '^[0-9a-f-]{36}[.](webp|png)$'
);
commit;
