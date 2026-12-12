import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addDays, addMonths, inSeason, longestRun, marks, monthWeeks, presence } from '../src/calendar.ts';
import { ranking } from '../src/scoring.ts';
import type { CheckinSummary, Member } from '../src/types.ts';

const member = (id: string): Member => ({ id, name: id, avatarUrl: null, isAdmin: false, createdAt: '2026-12-01T00:00:00Z' });
let nextId = 1;
const checkin = (userId: string, day: string, extra: Partial<CheckinSummary> = {}): CheckinSummary => ({
  id: nextId++, seasonId: 1, userId, day, createdAt: `${day}T12:00:00Z`, annulled: false, ...extra,
});

test('semanas do mês vão de segunda a domingo e cobrem o mês inteiro', () => {
  const december = monthWeeks('2026-12');
  assert.equal(december.length, 5);
  assert.equal(december[0][0], '2026-11-30');
  assert.equal(december[4][6], '2027-01-03');
  // fevereiro de 2027 começa na segunda e tem 4 semanas certinhas
  assert.deepEqual([monthWeeks('2027-02').length, monthWeeks('2027-02')[0][0]], [4, '2027-02-01']);
  // agosto de 2026 começa no sábado e precisa de 6
  assert.equal(monthWeeks('2026-08').length, 6);
});

test('meses e dias viram o ano', () => {
  assert.equal(addMonths('2026-12', 1), '2027-01');
  assert.equal(addMonths('2027-01', -1), '2026-12');
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
});

test('cada pessoa aparece uma vez por dia, na ordem de chegada', () => {
  const day = '2026-12-14';
  const list = [
    checkin('bia', day, { createdAt: `${day}T15:00:00Z` }),
    checkin('ana', day, { createdAt: `${day}T10:00:00Z`, annulled: true }),
    checkin('ana', day, { createdAt: `${day}T18:00:00Z` }),
    checkin('caio', day, { createdAt: `${day}T19:00:00Z`, annulled: true }),
    checkin('saiu', day),
  ];
  assert.deepEqual(presence(list, ['ana', 'bia', 'caio'].map(member)).get(day), [
    { userId: 'ana', annulled: false },
    { userId: 'bia', annulled: false },
    { userId: 'caio', annulled: true },
  ]);
});

test('os pontos marcados no calendário batem com a tabela', () => {
  const days = ['14', '15', '16', '17', '18', '19', '20', '21'].map((d) => `2026-12-${d}`);
  const list = days.map((d, i) => checkin('ana', d, { annulled: i === 1 }));
  const found = marks(list, 'ana');
  assert.deepEqual([...found.values()], ['point', 'annulled', 'point', 'point', 'point', 'point', 'extra', 'point']);
  const season = { id: 1, number: 1, startsOn: '2026-12-11', closedAt: null };
  const [row] = ranking([member('ana')], list, season);
  assert.equal([...found.values()].filter((m) => m === 'point').length, row.points);
});

test('refazer depois de anulado vale como treino do dia', () => {
  const list = [checkin('ana', '2026-12-14', { annulled: true }), checkin('ana', '2026-12-14')];
  assert.deepEqual([...marks(list, 'ana')], [['2026-12-14', 'point']]);
});

test('maior sequência', () => {
  assert.equal(longestRun([]), 0);
  assert.equal(longestRun(['2026-12-31', '2026-12-29', '2027-01-01', '2027-01-02']), 3);
});

test('o dia do encerramento ainda é da temporada; o intervalo não', () => {
  const seasons = [
    // 01h UTC do dia 21 ainda é dia 20
    { id: 1, number: 1, startsOn: '2026-12-11', closedAt: '2026-12-21T01:00:00Z' },
    { id: 2, number: 2, startsOn: '2026-12-25', closedAt: null },
  ];
  assert.deepEqual(['2026-12-10', '2026-12-11', '2026-12-20', '2026-12-21', '2026-12-25'].map((d) => inSeason(seasons, d)), [false, true, true, false, true]);
});
