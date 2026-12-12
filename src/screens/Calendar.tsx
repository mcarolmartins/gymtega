import { useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { backend } from '../backend/index.ts';
import { addDays, addMonths, inSeason, lastDay, longestRun, marks, monthOf, monthWeeks, presence, type Mark } from '../calendar.ts';
import { today, WEEKLY_CAP } from '../scoring.ts';
import type { Checkin, Data } from '../types.ts';
import { Avatar, dayLabel, message, shortDate } from '../ui.tsx';
import { usePosts } from './Posts.tsx';

/** month: o mês na tela. day: o dia escolhido. who: uma pessoa só, ou null para a galera toda. */
export type View = { month: string; day: string | null; who: string | null };

export const todayView = (): View => ({ month: monthOf(today()), day: today(), who: null });

/** Lê o que ficou guardado ao recarregar; qualquer coisa estranha vira "hoje". */
export function parseView(saved: any): View {
  if (!/^\d{4}-\d{2}$/.test(saved?.month)) return todayView();
  return {
    month: saved.month,
    day: /^\d{4}-\d{2}-\d{2}$/.test(saved.day) ? saved.day : null,
    who: typeof saved.who === 'string' ? saved.who : null,
  };
}

type Props = {
  data: Data;
  view: View;
  onView: (view: View) => void;
  onChange: () => Promise<void>;
  onPerson: (userId: string) => void;
  onCheckin: () => void;
};

const weekdays = ['S', 'T', 'Q', 'Q', 'S', 'S', 'D'];

const monthLabel = (month: string) => {
  const name = new Date(`${month}-15T12:00:00Z`).toLocaleDateString('pt-BR', { month: 'long', timeZone: 'UTC' });
  return `${name[0].toUpperCase()}${name.slice(1)} ${month.slice(0, 4)}`;
};
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const markLabel: Record<Mark, string> = { point: 'valeu ponto', extra: 'treino extra, sem ponto', annulled: 'anulado' };

export function Calendar({ data, view, onView, onChange, onPerson, onCheckin }: Props) {
  const now = today();
  const { month, day } = view;
  const person = data.members.find((m) => m.id === view.who) ?? null;
  const member = (id: string) => data.members.find((m) => m.id === id);

  const people = useMemo(() => presence(data.checkins, data.members), [data]);
  const mine = useMemo(() => marks(data.checkins, data.meId), [data]);
  const theirs = useMemo(() => (person ? marks(data.checkins, person.id) : null), [data, person?.id]);

  // dias com algum post, no filtro atual; hoje sempre entra, para dar para voltar a ele pelas setas
  const active = useMemo(() => [...new Set([...(theirs ?? people).keys(), now])].sort(), [people, theirs, now]);
  const firstDay = [...people.keys(), ...data.seasons.map((s) => s.startsOn), now].sort()[0];
  const canGo = (to: string) => to >= monthOf(firstDay) && to <= monthOf(now);

  // de que lado o mês novo entra
  const [from, setFrom] = useState<'left' | 'right' | null>(null);
  const goMonth = (to: string) => {
    if (to === month || !canGo(to)) return;
    setFrom(to < month ? 'left' : 'right');
    // o dia escolhido só continua se ainda estiver no mês da tela
    onView({ ...view, month: to, day: day && monthOf(day) === to ? day : to === monthOf(now) ? now : null });
  };
  const goDay = (to: string) => {
    if (monthOf(to) !== month) setFrom(to < `${month}-01` ? 'left' : 'right');
    onView({ ...view, month: monthOf(to), day: to });
  };

  // arrastar a grade para os lados troca de mês; para cima e para baixo continua rolando a página
  const grid = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number; dx: number; on: boolean } | null>(null);
  const dragged = useRef(false);
  const onDown = (e: ReactPointerEvent) => {
    dragged.current = false;
    if (e.isPrimary && e.button === 0) drag.current = { x: e.clientX, y: e.clientY, dx: 0, on: false };
  };
  const onMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || !e.isPrimary) return;
    d.dx = e.clientX - d.x;
    if (!d.on) {
      if (Math.abs(d.dx) < 10 || Math.abs(d.dx) < Math.abs(e.clientY - d.y)) return;
      d.on = dragged.current = true;
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    // na ponta (primeiro mês ou mês atual) a grade resiste
    const shift = canGo(addMonths(month, d.dx > 0 ? -1 : 1)) ? d.dx : d.dx / 5;
    if (grid.current) {
      grid.current.style.transition = 'none';
      grid.current.style.transform = `translateX(${shift}px)`;
    }
  };
  const onUp = (e: ReactPointerEvent) => {
    const d = drag.current;
    drag.current = null;
    if (!d?.on || !grid.current) return;
    grid.current.style.transition = 'transform 0.2s ease-out';
    grid.current.style.transform = '';
    if (e.type === 'pointerup' && Math.abs(d.dx) > 50) goMonth(addMonths(month, d.dx > 0 ? -1 : 1));
  };

  // as pessoas ficam numa fila que rola; a escolhida aparece mesmo que esteja no fim dela
  const filters = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const on = filters.current?.querySelector<HTMLElement>('[aria-pressed=true]');
    if (on && filters.current) filters.current.scrollLeft = on.offsetLeft - (filters.current.clientWidth - on.offsetWidth) / 2;
  }, [person?.id]);

  const inMonth = (d: string) => monthOf(d) === month;
  const weeks = monthWeeks(month);
  const seasonNotes = data.seasons.flatMap((s) => {
    const end = lastDay(s);
    return [
      ...(inMonth(s.startsOn) ? [{ day: s.startsOn, tag: `T${s.number}`, text: `${s.startsOn > now ? 'começa' : 'começou'} a Temporada ${s.number}` }] : []),
      ...(end && inMonth(end) ? [{ day: end, tag: 'fim', text: `fim da Temporada ${s.number}` }] : []),
    ];
  });

  function cell(d: string) {
    const future = d > now;
    const tag = seasonNotes.find((n) => n.day === d)?.tag;
    const classes: (string | false | undefined)[] = ['cell', !inMonth(d) && 'out', d === now && 'today', d === day && 'selected', !inSeason(data.seasons, d) && 'off'];
    const posted = people.get(d) ?? [];
    const trained = posted.filter((p) => !p.annulled);
    const [, m, dd] = d.split('-');
    let label = `${Number(dd)}/${m}`;
    let content;
    let heat = 0;

    if (theirs) {
      const mark = theirs.get(d);
      const valid = (x: string) => theirs.has(x) && theirs.get(x) !== 'annulled';
      classes.push(mark);
      // dias seguidos ficam ligados, para a sequência saltar aos olhos
      if (valid(d) && valid(addDays(d, 1))) classes.push('linked');
      if (mark) label += `, ${markLabel[mark]}`;
      content = mark === 'annulled' && <span className="cross" aria-hidden="true">✕</span>;
    } else {
      const me = mine.get(d);
      if (me) classes.push(me === 'annulled' ? 'me-annulled' : 'me');
      heat = Math.round((trained.length / Math.max(1, data.members.length)) * 45);
      label += `, ${trained.length ? plural(trained.length, 'pessoa treinou', 'pessoas treinaram') : future ? 'ainda não chegou' : 'ninguém treinou'}`;
      if (me) label += me === 'annulled' ? ', o seu foi anulado' : ', você treinou';
      const faces = trained.slice(0, trained.length > 3 ? 2 : 3);
      content = (
        <span className="faces" aria-hidden="true">
          {faces.map((p) => <Avatar key={p.userId} member={member(p.userId)!} />)}
          {trained.length > 3 && <small>+{trained.length - 2}</small>}
        </span>
      );
    }
    return (
      <button
        key={d}
        className={classes.filter(Boolean).join(' ')}
        style={heat ? { background: `color-mix(in srgb, var(--accent) ${heat}%, var(--card))` } : undefined}
        disabled={future}
        aria-pressed={d === day}
        aria-label={label}
        aria-current={d === now ? 'date' : undefined}
        onClick={() => goDay(d)}
      >
        {tag && <span className="tag" aria-hidden="true">{tag}</span>}
        <span className="number">{Number(dd)}</span>
        {content}
      </button>
    );
  }

  return (
    <>
      <h1>Calendário</h1>
      <div ref={filters} className="chips who-filter" role="group" aria-label="De quem">
        <button className={person ? '' : 'on'} aria-pressed={!person} onClick={() => onView({ ...view, who: null })}>Galera</button>
        {[...data.members]
          .sort((a, b) => Number(b.id === data.meId) - Number(a.id === data.meId) || a.name.localeCompare(b.name, 'pt-BR'))
          .map((m) => (
            <button key={m.id} className={m.id === person?.id ? 'on' : ''} aria-pressed={m.id === person?.id} onClick={() => onView({ ...view, who: m.id })}>
              <Avatar member={m} /> {m.id === data.meId ? 'Só eu' : m.name}
            </button>
          ))}
      </div>

      <div className="month-bar">
        <button disabled={!canGo(addMonths(month, -1))} onClick={() => goMonth(addMonths(month, -1))} aria-label="Mês anterior">‹</button>
        <h2 aria-live="polite">{monthLabel(month)}</h2>
        <button disabled={!canGo(addMonths(month, 1))} onClick={() => goMonth(addMonths(month, 1))} aria-label="Próximo mês">›</button>
        {(month !== monthOf(now) || day !== now) && <button className="to-today" onClick={() => goDay(now)}>Hoje</button>}
      </div>

      <div
        className="month-swipe"
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        onClickCapture={(e) => {
          // soltar o dedo depois de arrastar não escolhe o dia embaixo dele
          if (dragged.current) e.stopPropagation();
          dragged.current = false;
        }}
      >
        <div key={month} ref={grid} className={['month', person && 'solo', from && `from-${from}`].filter(Boolean).join(' ')}>
          {weekdays.map((w, i) => <span key={i} className="weekday" aria-hidden="true">{w}</span>)}
          {person && <span className="weekday" aria-hidden="true">pts</span>}
          {weeks.map((week) => {
            const points = theirs ? week.filter((d) => theirs.get(d) === 'point').length : 0;
            return [
              ...week.map(cell),
              person && (
                <span
                  key={`pts-${week[0]}`}
                  className={points >= WEEKLY_CAP ? 'week-points full' : 'week-points'}
                  aria-label={`Semana: ${points} de ${WEEKLY_CAP} pontos`}
                >
                  {week[0] <= now && `${points}/${WEEKLY_CAP}`}
                </span>
              ),
            ];
          })}
        </div>
      </div>

      <div className="month-notes">
        <Summary data={data} month={month} people={people} marked={theirs} />
        {seasonNotes.map((n) => <p key={n.tag + n.day} className="muted">{shortDate(n.day)} · {n.text}</p>)}
        <p className="muted legend">
          {person ? (
            <><i className="point" /> ponto <i className="extra" /> extra, sem ponto <i className="annulled" /> anulado</>
          ) : (
            <><i className="me" /> você treinou <i className="heat" /> quanto mais verde, mais gente</>
          )}
        </p>
      </div>

      {day ? (
        <Day
          data={data}
          day={day}
          now={now}
          who={person?.id ?? null}
          posted={people.get(day) ?? []}
          previous={active.filter((d) => d < day).at(-1)}
          next={active.find((d) => d > day)}
          onDay={goDay}
          onChange={onChange}
          onPerson={onPerson}
          onCheckin={onCheckin}
        />
      ) : (
        <p className="muted pick">Toque num dia para ver quem treinou.</p>
      )}
    </>
  );
}

/** O mês em uma ou duas linhas. */
function Summary({ data, month, people, marked }: { data: Data; month: string; people: ReturnType<typeof presence>; marked: Map<string, Mark> | null }) {
  if (marked) {
    const days = [...marked].filter(([d, m]) => monthOf(d) === month && m !== 'annulled');
    if (!days.length) return <p>Nenhum treino neste mês.</p>;
    const points = days.filter(([, m]) => m === 'point').length;
    return (
      <p>
        <strong>{plural(days.length, 'treino', 'treinos')}</strong> · {plural(points, 'ponto', 'pontos')} · maior sequência: {plural(longestRun(days.map(([d]) => d)), 'dia', 'dias')}
      </p>
    );
  }

  let total = 0;
  let busiest = { day: '', count: 0 };
  const perPerson = new Map<string, number>();
  for (const [d, list] of people) {
    if (monthOf(d) !== month) continue;
    const trained = list.filter((p) => !p.annulled);
    total += trained.length;
    if (trained.length > busiest.count) busiest = { day: d, count: trained.length };
    for (const p of trained) perPerson.set(p.userId, (perPerson.get(p.userId) ?? 0) + 1);
  }
  if (!total) return <p>Nenhum treino neste mês.</p>;
  const most = Math.max(...perPerson.values());
  const top = data.members.filter((m) => perPerson.get(m.id) === most).map((m) => m.name);
  return (
    <>
      <p><strong>{plural(total, 'treino', 'treinos')}</strong> · dia mais cheio: {shortDate(busiest.day)}, com {plural(busiest.count, 'pessoa', 'pessoas')}</p>
      <p>
        Quem mais treinou: <strong>{top.length > 3 ? `${top.slice(0, 3).join(', ')} e mais ${top.length - 3}` : top.join(', ')}</strong> ({plural(most, 'dia', 'dias')})
      </p>
    </>
  );
}

type DayProps = {
  data: Data;
  day: string;
  now: string;
  who: string | null;
  posted: { userId: string; annulled: boolean }[];
  previous: string | undefined;
  next: string | undefined;
  onDay: (day: string) => void;
  onChange: () => Promise<void>;
  onPerson: (userId: string) => void;
  onCheckin: () => void;
};

/** O dia escolhido: quem treinou, quem faltou e os posts, iguais aos do feed. */
function Day({ data, day, now, who, posted, previous, next, onDay, onChange, onPerson, onCheckin }: DayProps) {
  // os dias já abertos ficam guardados: voltar a um deles é na hora, e ele se atualiza por trás
  const [loaded, setLoaded] = useState<Record<string, Checkin[]>>({});
  const [failed, setFailed] = useState('');
  const [attempt, setAttempt] = useState(0);
  const all = loaded[day];
  const posts = (all ?? []).filter((p) => !who || p.userId === who);

  useEffect(() => {
    let stale = false;
    setFailed('');
    backend.day(day).then(
      (found) => !stale && setLoaded((l) => ({ ...l, [day]: found })),
      (e) => !stale && setFailed(message(e)),
    );
    return () => {
      stale = true;
    };
  }, [day, data, attempt]);

  const { card, dialogs, error, setError } = usePosts({
    data,
    posts,
    onPosts: (change) => setLoaded((l) => ({ ...l, [day]: change(l[day] ?? []) })),
    onChange,
    onPerson,
  });
  useEffect(() => setError(''), [day]);

  // trocar de dia lá embaixo, pelas setas presas no topo, começa do primeiro post do outro dia
  const box = useRef<HTMLDivElement>(null);
  const jump = useRef(false);
  const move = (to: string) => {
    jump.current = (box.current?.getBoundingClientRect().top ?? 0) < 0;
    onDay(to);
  };
  useLayoutEffect(() => {
    if (jump.current) box.current?.scrollIntoView({ block: 'start' });
    jump.current = false;
  }, [day]);

  const member = (id: string) => data.members.find((m) => m.id === id);
  const shown = posted.filter((p) => !who || p.userId === who);
  const season = data.seasons.find((s) => !s.closedAt && s.startsOn <= now);
  const missing = who || !posted.length || !inSeason(data.seasons, day)
    ? []
    : data.members.filter((m) => today(new Date(m.createdAt)) <= day && !posted.some((p) => p.userId === m.id));
  const canCheckin = day === now && season && (!who || who === data.meId) && !posted.some((p) => p.userId === data.meId && !p.annulled);
  const postOf = (id: string) => {
    const post = posts.find((p) => p.userId === id);
    if (post) box.current?.querySelector(`#checkin-${post.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const empty = () => {
    if (who && posted.length) return who === data.meId ? 'Você não treinou nesse dia.' : `${member(who)?.name} não treinou nesse dia.`;
    if (day === now) return 'Ninguém treinou hoje ainda.';
    if (!inSeason(data.seasons, day)) return 'Nesse dia não tinha temporada rolando.';
    return 'Ninguém treinou nesse dia. Todo mundo descansando.';
  };

  return (
    <div ref={box} className="day-view">
      {dialogs}
      <div className="day-bar">
        <button disabled={!previous} onClick={() => previous && move(previous)} aria-label="Dia anterior com treino">‹</button>
        <button className="date" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })} aria-label={`${dayLabel(day)}. Voltar ao calendário`}>
          {dayLabel(day)}
        </button>
        <button disabled={!next} onClick={() => next && move(next)} aria-label="Próximo dia com treino">›</button>
      </div>

      {shown.length > 1 && (
        <div className="trained" role="group" aria-label="Quem postou">
          {[...shown].reverse().map((p) => {
            const m = member(p.userId)!;
            return (
              <button key={m.id} className={p.annulled ? 'annulled' : ''} onClick={() => postOf(m.id)} aria-label={`Ir para o treino de ${m.name}`}>
                <Avatar member={m} />
                <small>{m.name}</small>
              </button>
            );
          })}
        </div>
      )}
      {missing.length > 0 && (
        <p className="muted">{day === now ? 'Ainda não treinaram' : 'Faltaram'}: {missing.map((m) => m.name).join(', ')}</p>
      )}

      {!shown.length && !posts.length && <p className="muted pick">{empty()}</p>}
      {canCheckin && <button className="primary" onClick={onCheckin}>Fazer check-in</button>}

      {(error || failed) && <p className="error">{error || failed}</p>}
      {failed && <button onClick={() => setAttempt(attempt + 1)}>Tentar de novo</button>}
      {posts.map((post) => card(post))}
      {/* já se sabe quantos posts vêm: o lugar deles fica reservado */}
      {!all && !failed && shown.map((p) => (
        <article key={p.userId} aria-busy="true" aria-label="Carregando">
          <div className="skeleton line" />
          <div className="photo skeleton" />
        </article>
      ))}
    </div>
  );
}
