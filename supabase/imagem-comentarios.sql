-- imagem nos comentários: o arquivo fica no bucket photos, na pasta de quem comentou.
-- com imagem o texto pode ficar vazio; sem imagem continua obrigatório.
alter table public.comments add column image_path text;

alter table public.comments drop constraint comments_body_check;
alter table public.comments add constraint comments_body_check
  check (char_length(btrim(body)) <= 500 and (image_path is not null or char_length(btrim(body)) >= 1));

grant insert (image_path) on public.comments to authenticated;

-- só dá para anexar imagem da própria pasta
drop policy "comentar" on public.comments;
create policy "comentar" on public.comments for insert to authenticated
  with check (
    user_id = (select auth.uid()) and (select public.is_approved())
    and (image_path is null or split_part(image_path, '/', 1) = (select auth.uid())::text)
  );
