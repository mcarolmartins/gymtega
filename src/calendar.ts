// Contas do calendário: tudo sai dos resumos de check-in que o app já carrega, sem busca nova por mês.
import { today, WEEKLY_CAP, weekOf } from './scoring.ts';
import type { CheckinSummary, Member, Season } from './types.ts';

const DAY_MS = 24 * 60 * 60 * 1000;

/** AAAA-MM de um dia AAAA-MM-DD. */
export const monthOf = (day: string) => day.slice(0, 7);

export const addDays = (day: string, n: number) =>
  new Date(Date.parse(`${day}T00:00:00Z`) + n * DAY_MS).toISOString().slice(0, 10);

export const addMonths = (month: string, n: number) => {
  const [y, m] = month.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7);
};

/** Semanas do mês, de segunda a domingo, completas com os dias dos meses vizinhos. */
export function monthWeeks(month: string): string[][] {
  const first = `${month}-01`;
  const weekday = (new Date(`${first}T00:00:00Z`).getUTCDay() + 6) % 7;
  const weeks: string[][] = [];
  for (let monday = addDays(first, -weekday); monthOf(monday) <= month; monday = addDays(monday, 7)) {
    weeks.push(Array.from({ length: 7 }, (_, i) => addDays(monday, i)));
  }
  return weeks;
}

export type Presence = { userId: string; annulled: boolean };

/** Quem postou em cada dia, na ordem de chegada. Só fica como anulado quem não tem outro treino valendo no dia. */
export function presence(checkins: CheckinSummary[], members: Member[]): Map<string, Presence[]> {
  const known = new Set(members.map((m) => m.id));
  const days = new Map<string, Presence[]>();
  for (const c of [...checkins].sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt))) {
    if (!known.has(c.userId)) continue;
    const list = days.get(c.day) ?? [];
    if (!days.has(c.day)) days.set(c.day, list);
    const same = list.find((p) => p.userId === c.userId);
    if (!same) list.push({ userId: c.userId, annulled: c.annulled });
    else if (!c.annulled) same.annulled = false;
  }
  return days;
}

/** point: somou ponto. extra: treinou além dos 5 da semana. annulled: só teve treino anulado. */
export type Mark = 'point' | 'extra' | 'annulled';

/** O que cada dia valeu para uma pessoa, pela mesma regra da tabela. */
export function marks(checkins: CheckinSummary[], userId: string): Map<string, Mark> {
  const result = new Map<string, Mark>();
  const perWeek = new Map<string, Set<string>>();
  const mine = checkins.filter((c) => c.userId === userId).sort((a, b) => a.day.localeCompare(b.day));
  for (const c of mine) {
    if (c.annulled) {
      if (!result.has(c.day)) result.set(c.day, 'annulled');
      continue;
    }
    const week = `${c.seasonId}-${weekOf(c.day)}`;
    const counted = perWeek.get(week) ?? new Set<string>();
    perWeek.set(week, counted);
    if (counted.has(c.day) || counted.size < WEEKLY_CAP) {
      counted.add(c.day);
      result.set(c.day, 'point');
    } else if (result.get(c.day) !== 'point') result.set(c.day, 'extra');
  }
  return result;
}

/** Maior sequência de dias seguidos numa lista de dias. */
export function longestRun(days: string[]): number {
  let best = 0;
  let run = 0;
  let previous = '';
  for (const day of [...new Set(days)].sort()) {
    run = previous && addDays(previous, 1) === day ? run + 1 : 1;
    best = Math.max(best, run);
    previous = day;
  }
  return best;
}

/** Último dia de uma temporada (horário de Brasília), ou null se ainda está aberta. */
export const lastDay = (season: Season) => (season.closedAt ? today(new Date(season.closedAt)) : null);

export const inSeason = (seasons: Season[], day: string) =>
  seasons.some((s) => s.startsOn <= day && (!s.closedAt || day <= lastDay(s)!));
