import assert from 'node:assert/strict';
import { test } from 'node:test';
import { annulment, earnsPoint, ranking, today, weekOf } from '../src/scoring.ts';
import type { Checkin, Member, Season } from '../src/types.ts';

const season: Season = { id: 1, number: 1, startsOn: '2026-12-11', closedAt: null };
const member = (id: string): Member => ({ id, name: id, avatarUrl: null, isAdmin: false, createdAt: '2026-12-01T00:00:00Z' });
let nextId = 1;
const checkin = (userId: string, day: string, extra: Partial<Checkin> = {}): Checkin => ({
  id: nextId++, seasonId: 1, userId, day, createdAt: `${day}T12:00:00Z`, activity: 'Corrida',
  caption: '', photoPath: 'x', annulled: false, needed: 5, likes: [], dislikes: [], comments: 0, ...extra,
});
// 14/12/2026 é segunda-feira
const week = ['14', '15', '16', '17', '18', '19', '20'].map((d) => `2026-12-${d}`);

test('semana vai de segunda a domingo', () => {
  assert.equal(weekOf('2026-12-14'), weekOf('2026-12-20'));
  assert.equal(weekOf('2026-12-13') + 1, weekOf('2026-12-14'));
});

test('o dia vira à meia-noite de Brasília', () => {
  assert.equal(today(new Date('2026-12-15T02:59:00Z')), '2026-12-14');
  assert.equal(today(new Date('2026-12-15T03:00:00Z')), '2026-12-15');
});

test('7 dias treinados valem 5 pontos, mas contam 7 na sequência', () => {
  const [row] = ranking([member('ana')], week.map((d) => checkin('ana', d)), season);
  assert.equal(row.points, 5);
  assert.equal(row.streak, 7);
});

test('se um dia é anulado, o 6º entra no lugar', () => {
  const list = week.slice(0, 6).map((d, i) => checkin('ana', d, { annulled: i === 0 }));
  const [row] = ranking([member('ana')], list, season);
  assert.equal(row.points, 5);
  assert.equal(row.annulled, 1);
});

test('refazer no mesmo dia vale um ponto só', () => {
  const list = [checkin('ana', week[0], { annulled: true }), checkin('ana', week[0])];
  assert.equal(ranking([member('ana')], list, season)[0].points, 1);
});

test('desempate: menos anulados, depois sequência, depois quem chegou primeiro', () => {
  const members = ['anulado', 'salteado', 'tarde', 'cedo'].map(member);
  const list = [
    checkin('anulado', week[0]), checkin('anulado', week[1]), checkin('anulado', week[2], { annulled: true }),
    checkin('salteado', week[0]), checkin('salteado', week[2]),
    checkin('tarde', week[1]), checkin('tarde', week[2]),
    checkin('cedo', week[0]), checkin('cedo', week[1]),
  ];
  assert.deepEqual(ranking(members, list, season).map((r) => r.member.id), ['cedo', 'tarde', 'salteado', 'anulado']);
});

test('com 10 pessoas são precisos 5 dislikes', () => {
  const members = Array.from({ length: 10 }, (_, i) => member(`m${i}`));
  assert.equal(annulment('2026-12-14T12:00:00Z', 4, members).annulled, false);
  assert.equal(annulment('2026-12-14T12:00:00Z', 5, members).annulled, true);
});

test('quem entra depois da votação não muda o resultado', () => {
  const late = { ...member('novo'), createdAt: '2027-01-10T00:00:00Z' };
  const result = annulment('2026-12-14T12:00:00Z', 2, [member('a'), member('b'), member('c'), late]);
  assert.deepEqual(result, { needed: 2, annulled: true });
});

test('o 6º dia da semana não soma ponto, mas a semana seguinte volta a somar', () => {
  const five = week.slice(0, 5).map((d) => checkin('ana', d));
  assert.equal(earnsPoint(five.slice(0, 4), 'ana', 1, week[4]), true);
  assert.equal(earnsPoint(five, 'ana', 1, week[5]), false);
  assert.equal(earnsPoint(five, 'ana', 1, '2026-12-21'), true);
});
