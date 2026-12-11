-- cada pessoa pode apagar os próprios check-ins (os votos vão junto pelo on delete cascade)
grant delete on public.checkins to authenticated;

create policy "apagar o proprio checkin" on public.checkins for delete to authenticated
  using (user_id = (select auth.uid()));

-- e a foto do check-in, que fica na pasta da própria pessoa
create policy "apagar a propria foto" on storage.objects for delete to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
