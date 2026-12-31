-- Apply after aprovacao.sql in an authorized environment.
begin;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('motivation-banners', 'motivation-banners', false, 5242880, array['image/webp']);

create policy "read own motivational banner"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'motivation-banners'
    and (select public.is_approved())
    and storage.foldername(name) = ARRAY[(select auth.uid())::text]
  );

commit;
