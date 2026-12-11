-- avisos para o dono do post: quando o VAR anula o check-in e quando alguém comenta.
-- cada um sai uma única vez (as colunas marcam o que já foi avisado).

alter table public.checkins add column annul_notified_at timestamptz;
alter table public.comments add column notified_at timestamptz;

grant select, update on public.comments to service_role;
grant select on public.votes to service_role;
grant execute on function public.is_annulled(bigint) to service_role;
