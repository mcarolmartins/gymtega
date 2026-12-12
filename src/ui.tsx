import type { Member } from './types.ts';

export function Avatar({ member }: { member: Member }) {
  return member.avatarUrl ? (
    <img className="avatar" src={member.avatarUrl} alt="" />
  ) : (
    <span className="avatar">{member.name.slice(0, 1).toUpperCase()}</span>
  );
}

export const message = (e: unknown) => (e instanceof Error ? e.message : 'Algo deu errado. Tente de novo.');

export const shortDate = (iso: string) =>
  new Date(iso.length === 10 ? `${iso}T12:00:00` : iso).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });

/** "30/11/2026 - Segunda-feira" (o dia já vem no horário de Brasília) */
export const dayLabel = (day: string) => {
  const date = new Date(`${day}T12:00:00Z`);
  const weekday = date.toLocaleDateString('pt-BR', { weekday: 'long', timeZone: 'UTC' });
  const [y, m, d] = day.split('-');
  return `${d}/${m}/${y} - ${weekday[0].toUpperCase()}${weekday.slice(1)}`;
};
