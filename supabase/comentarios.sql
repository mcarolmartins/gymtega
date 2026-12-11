-- comentários nos check-ins: quem está aprovado lê e comenta; cada um apaga os próprios.
-- quando o check-in é apagado, os comentários vão junto (on delete cascade).

create table public.comments (
  id bigint generated always as identity primary key,
  checkin_id bigint not null references public.checkins (id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 500),
  created_at timestamptz not null default now()
);
create index comments_checkin on public.comments (checkin_id, created_at);
create index comments_user on public.comments (user_id);

alter table public.comments enable row level security;

revoke all on public.comments from anon, authenticated;
grant select, delete on public.comments to authenticated;
grant insert (checkin_id, body) on public.comments to authenticated;

create policy "ler comentarios" on public.comments for select to authenticated
  using ((select public.is_approved()));

create policy "comentar" on public.comments for insert to authenticated
  with check (user_id = (select auth.uid()) and (select public.is_approved()));

create policy "apagar o proprio comentario" on public.comments for delete to authenticated
  using (user_id = (select auth.uid()));

-- o feed mostra quantos comentários cada post tem
-- (colunas listadas: c.* hoje traria notified_at, que a view não tem, e o replace falharia)
create or replace view public.checkins_view with (security_invoker = true) as
select
  c.id, c.season_id, c.user_id, c.day, c.created_at, c.activity, c.caption, c.photo_path,
  public.is_annulled(c.id) as annulled,
  public.dislikes_needed(c.created_at) as needed,
  array(select v.user_id from public.votes v where v.checkin_id = c.id and v.value = 1) as likes,
  array(select v.user_id from public.votes v where v.checkin_id = c.id and v.value = -1) as dislikes,
  (select count(*) from public.comments m where m.checkin_id = c.id)::int as comments
from public.checkins c;
