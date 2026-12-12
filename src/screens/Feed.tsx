import { useEffect, useRef, useState } from 'react';
import { backend } from '../backend/index.ts';
import { ranking } from '../scoring.ts';
import type { Checkin, Data } from '../types.ts';
import { Icon } from '../icons.tsx';
import { Avatar, dayLabel, message } from '../ui.tsx';
import { usePosts } from './Posts.tsx';

const PAGE = 20;

type Props = {
  data: Data;
  onChange: () => Promise<void>;
  /** post a mostrar, vindo de uma notificação */
  focus?: number | null;
  /** a notificação era de comentário: abre também a conversa do post */
  focusComments?: boolean;
  onFocused?: () => void;
  /** feed de uma pessoa só, com a barra de voltar no topo */
  person?: string;
  onBack?: () => void;
  /** toque no nome ou na foto de quem postou */
  onPerson?: (userId: string) => void;
  /** no feed de uma pessoa: abre o calendário dela */
  onCalendar?: (userId: string) => void;
};

export function Feed({ data, onChange, focus = null, focusComments = false, onFocused, person, onBack, onPerson, onCalendar }: Props) {
  const [posts, setPosts] = useState<Checkin[]>([]);
  const [status, setStatus] = useState<'loading' | 'more' | 'end' | 'failed'>('loading');
  const [flash, setFlash] = useState<number | null>(null);
  const sentinel = useRef<HTMLDivElement>(null);
  const current = useRef<Checkin[]>([]);
  // uma busca de cada vez, para a página seguinte e a atualização não se atropelarem
  const queue = useRef<Promise<unknown>>(Promise.resolve());

  const run = (task: () => Promise<void>) => {
    queue.current = queue.current.then(task).catch((e) => {
      setError(message(e));
      setStatus('failed');
    });
  };
  const show = (next: Checkin[], more: boolean) => {
    current.current = next;
    setPosts(next);
    setStatus(more ? 'more' : 'end');
  };

  const { card, dialogs, talk, error, setError } = usePosts({
    data,
    posts,
    onPosts: (change) => show(change(current.current), status !== 'end'),
    onChange,
    onPerson,
  });

  const fetching = useRef(false);
  const loadMore = () => {
    if (fetching.current) return;
    fetching.current = true;
    run(async () => {
      try {
        const loaded = current.current;
        const page = await backend.feed({ after: loaded.at(-1), limit: PAGE, userId: person });
        show([...loaded, ...page], page.length === PAGE);
      } finally {
        fetching.current = false;
      }
    });
  };

  // os dados do app recarregaram (voto, volta ao app): atualiza o que já está na tela e traz os novos do topo
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      loadMore();
      return;
    }
    run(async () => {
      const last = current.current.at(-1);
      if (!last) return show(await backend.feed({ limit: PAGE, userId: person }), true);
      show(await backend.feed({ upTo: last, userId: person }), status !== 'end');
    });
  }, [data]);

  // rolagem infinita: busca a próxima página quando o fim da lista chega perto da tela
  useEffect(() => {
    if (status !== 'more' || !sentinel.current) return;
    const observer = new IntersectionObserver((entries) => entries[0].isIntersecting && loadMore(), {
      rootMargin: '800px',
    });
    observer.observe(sentinel.current);
    return () => observer.disconnect();
  }, [status, posts.length]);

  // post de uma notificação: carrega o feed até ele, se preciso, e rola até lá
  const target = focus === null ? undefined : data.checkins.find((c) => c.id === focus);
  const loadedTarget = posts.some((p) => p.id === focus);
  useEffect(() => {
    if (focus === null) return;
    if (!loadedTarget) {
      if (target) run(async () => show(await backend.feed({ upTo: target, userId: person }), true));
      return;
    }
    document.getElementById(`checkin-${focus}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    setFlash(focus);
    if (focusComments) talk(posts.find((p) => p.id === focus) ?? null);
    onFocused?.();
  }, [focus, loadedTarget, target?.id]);

  return (
    <>
      {dialogs}
      {person ? <PersonBar data={data} userId={person} onBack={onBack} onCalendar={onCalendar} /> : <h1>Feed</h1>}
      {error && <p className="error">{error}</p>}
      {status === 'end' && !posts.length && person && <p className="muted">Nenhum treino por aqui ainda.</p>}
      {status === 'end' && !posts.length && !person && (
        <div className="done">
          <svg viewBox="0 0 100 100" aria-hidden="true">
            <path d="M62 14a38 38 0 1 0 24 54 32 32 0 0 1-24-54z" />
            <path className="line" strokeWidth="5" strokeLinejoin="round" d="M68 22h14L68 38h14" />
          </svg>
          <strong>Tá todo mundo dormindo?</strong>
          <span className="muted">Poste o primeiro treino e acorde a galera.</span>
        </div>
      )}
      {posts.flatMap((post, i) => {
        const newDay = i === 0 || posts[i - 1].day !== post.day;
        const heading = newDay && <h2 key={`dia-${post.day}`} className="day">{dayLabel(post.day)}</h2>;
        return [
          heading,
          card(post, { flash: post.id === flash, onFlashEnd: () => setFlash(null) }),
        ];
      })}
      {(status === 'loading' || status === 'more') && (
        <div ref={sentinel} aria-busy="true" aria-label="Carregando">
          <div className="photo skeleton" />
        </div>
      )}
      {status === 'failed' && <button onClick={() => { setError(''); setStatus('more'); loadMore(); }}>Tentar de novo</button>}
    </>
  );
}

/** Topo do feed de uma pessoa: voltar, foto, nome e como ela está na temporada. */
function PersonBar({ data, userId, onBack, onCalendar }: { data: Data; userId: string } & Pick<Props, 'onBack' | 'onCalendar'>) {
  const member = data.members.find((m) => m.id === userId);
  const season = data.seasons.find((s) => !s.closedAt) ?? data.seasons.at(-1);
  const rows = season ? ranking(data.members, data.checkins, season) : [];
  const position = rows.findIndex((r) => r.member.id === userId);
  const row = rows[position];
  const total = data.checkins.filter((c) => c.userId === userId && (!season || c.seasonId === season.id)).length;
  return (
    <header className="person-bar">
      <button className="back" onClick={onBack} aria-label="Voltar">‹</button>
      {member && <Avatar member={member} />}
      <div>
        <h1>{member?.name ?? 'Participante'}</h1>
        {row && (
          <p className="muted">
            {position + 1}º · {row.points} {row.points === 1 ? 'ponto' : 'pontos'} · {total} {total === 1 ? 'treino' : 'treinos'}
          </p>
        )}
      </div>
      {onCalendar && (
        <button className="to-calendar" onClick={() => onCalendar(userId)} aria-label={`Calendário de ${member?.name ?? 'participante'}`}>
          <Icon name="calendar" />
        </button>
      )}
    </header>
  );
}
