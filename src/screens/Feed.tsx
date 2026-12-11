import { useEffect, useRef, useState } from 'react';
import { backend } from '../backend/index.ts';
import { ranking, votingOpen } from '../scoring.ts';
import type { Checkin, Data } from '../types.ts';
import { Icon } from '../icons.tsx';
import { Avatar, message } from '../ui.tsx';
import { Comments } from './Comments.tsx';

const PAGE = 20;
const PAGO = 'PAGO 💪🏽';
const VAR = 'VAR 📺';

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
};

/** "30/11/2026 - Segunda-feira" (o dia já vem no horário de Brasília) */
const dayLabel = (day: string) => {
  const date = new Date(`${day}T12:00:00Z`);
  const weekday = date.toLocaleDateString('pt-BR', { weekday: 'long', timeZone: 'UTC' });
  const [y, m, d] = day.split('-');
  return `${d}/${m}/${y} - ${weekday[0].toUpperCase()}${weekday.slice(1)}`;
};

const time = (iso: string) =>
  new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' });

export function Feed({ data, onChange, focus = null, focusComments = false, onFocused, person, onBack, onPerson }: Props) {
  const [posts, setPosts] = useState<Checkin[]>([]);
  const [status, setStatus] = useState<'loading' | 'more' | 'end' | 'failed'>('loading');
  const [urls, setUrls] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const [flash, setFlash] = useState<number | null>(null);
  const [removing, setRemoving] = useState<Checkin | null>(null);
  const [talking, setTalking] = useState<Checkin | null>(null);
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
    if (focusComments) setTalking(posts.find((p) => p.id === focus) ?? null);
    onFocused?.();
  }, [focus, loadedTarget, target?.id]);

  const missing = posts.map((p) => p.photoPath).filter((p) => !urls[p]);
  const missingKey = missing.join();
  useEffect(() => {
    if (!missing.length) return;
    backend.photoUrls(missing).then(
      (found) => setUrls((u) => ({ ...u, ...found })),
      (e) => setError(message(e)),
    );
  }, [missingKey]);

  const member = (id: string) => data.members.find((m) => m.id === id);
  const names = (ids: string[]) => ids.map((id) => member(id)?.name).join(', ');

  async function vote(id: number, value: 1 | -1 | 0) {
    setError('');
    try {
      await backend.vote(id, value);
    } catch (e) {
      setError(message(e));
    }
    await onChange();
  }

  return (
    <>
      {removing && (
        <ConfirmDelete
          post={removing}
          onClose={() => setRemoving(null)}
          onDeleted={async () => {
            const id = removing.id;
            setRemoving(null);
            show(current.current.filter((p) => p.id !== id), status !== 'end');
            await onChange();
          }}
        />
      )}
      {talking && (
        <Comments
          data={data}
          post={talking}
          onClose={() => setTalking(null)}
          onCount={(id, comments) => show(current.current.map((p) => (p.id === id ? { ...p, comments } : p)), status !== 'end')}
        />
      )}
      {person ? <PersonBar data={data} userId={person} onBack={onBack} /> : <h1>Feed</h1>}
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
        const author = member(post.userId);
        const newDay = i === 0 || posts[i - 1].day !== post.day;
        const heading = newDay && <h2 key={`dia-${post.day}`} className="day">{dayLabel(post.day)}</h2>;
        if (!author) return [heading];
        const open = votingOpen(post) && post.userId !== data.meId;
        const mine = post.likes.includes(data.meId) ? 1 : post.dislikes.includes(data.meId) ? -1 : 0;
        return [
          heading,
          <article
            key={post.id}
            id={`checkin-${post.id}`}
            className={[post.annulled && 'annulled', post.id === flash && 'focused'].filter(Boolean).join(' ')}
            onAnimationEnd={(e) => e.target === e.currentTarget && setFlash(null)}
          >
            <header>
              {onPerson ? (
                <button className="who" onClick={() => onPerson(author.id)} aria-label={`Ver os treinos de ${author.name}`}>
                  <Avatar member={author} />
                  <strong>{author.name}</strong>
                </button>
              ) : (
                <>
                  <Avatar member={author} />
                  <strong>{author.name}</strong>
                </>
              )}
              <span className="muted">{time(post.createdAt)}</span>
              {post.userId === data.meId && (
                <button className="trash" onClick={() => setRemoving(post)} aria-label="Apagar check-in">
                  <Icon name="trash" />
                </button>
              )}
            </header>
            {urls[post.photoPath] ? (
              <img className="photo skeleton" src={urls[post.photoPath]} alt={`Treino de ${author.name}`} loading="lazy" />
            ) : (
              <div className="photo skeleton" />
            )}
            <p><strong>{post.activity}</strong> {post.caption}</p>
            {post.annulled && <p className="error">Anulado pelo {VAR}</p>}
            <div className="row">
              <button disabled={!open} className={mine === 1 ? 'on' : ''} aria-pressed={mine === 1} onClick={() => vote(post.id, mine === 1 ? 0 : 1)}>
                {PAGO} {post.likes.length}
              </button>
              <button disabled={!open} className={mine === -1 ? 'on' : ''} aria-pressed={mine === -1} onClick={() => vote(post.id, mine === -1 ? 0 : -1)}>
                {VAR} {post.dislikes.length}
              </button>
              <button className="talk" onClick={() => setTalking(post)} aria-label={`Comentários (${post.comments})`}>
                <Icon name="comment" /> {post.comments}
              </button>
            </div>
            {post.likes.length > 0 && <p className="muted">{PAGO}: {names(post.likes)}</p>}
            {post.dislikes.length > 0 && <p className="muted">{VAR}: {names(post.dislikes)}</p>}
            <p className="muted">
              {votingOpen(post) ? `${post.dislikes.length} de ${post.needed} no VAR para anular` : 'Votação encerrada'}
            </p>
          </article>,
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

/** Confirmação antes de apagar o próprio check-in. */
function ConfirmDelete({ post, onClose, onDeleted }: { post: Checkin; onClose: () => void; onDeleted: () => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function remove() {
    setBusy(true);
    setError('');
    try {
      await backend.deleteCheckin(post.id);
    } catch (e) {
      setError(message(e));
      setBusy(false);
      return;
    }
    await onDeleted();
  }

  return (
    <div className="ask" role="dialog" aria-modal="true" aria-labelledby="apagar-titulo" onClick={(e) => e.target === e.currentTarget && !busy && onClose()}>
      <div className="sheet">
        <h1 id="apagar-titulo">Apagar check-in?</h1>
        <p className="muted">
          O treino de {post.activity} do dia {dayLabel(post.day).slice(0, 5)} some do feed, junto com a foto e os votos. Não dá para desfazer.
        </p>
        <button className="danger" disabled={busy} onClick={remove}>{busy ? 'Apagando…' : 'Apagar'}</button>
        <button className="link" disabled={busy} onClick={onClose}>Cancelar</button>
        {error && <p className="error">{error}</p>}
      </div>
    </div>
  );
}

/** Topo do feed de uma pessoa: voltar, foto, nome e como ela está na temporada. */
function PersonBar({ data, userId, onBack }: { data: Data; userId: string; onBack?: () => void }) {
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
    </header>
  );
}
