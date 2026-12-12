import { useEffect, useState } from 'react';
import { backend } from '../backend/index.ts';
import { votingOpen } from '../scoring.ts';
import type { Checkin, Data } from '../types.ts';
import { Icon } from '../icons.tsx';
import { Avatar, dayLabel, message } from '../ui.tsx';
import { Comments } from './Comments.tsx';

const PAGO = 'PAGO 💪🏽';
const VAR = 'VAR 📺';

const time = (iso: string) =>
  new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' });

type Options = {
  data: Data;
  /** os posts na tela, para buscar as fotos */
  posts: Checkin[];
  /** muda a lista de quem chama (post apagado, número de comentários) */
  onPosts: (change: (posts: Checkin[]) => Checkin[]) => void;
  onChange: () => Promise<void>;
  onPerson?: (userId: string) => void;
};

/** O post e tudo que se faz nele (votar, comentar, apagar), igual no feed e no calendário. */
export function usePosts({ data, posts, onPosts, onChange, onPerson }: Options) {
  const [urls, setUrls] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const [removing, setRemoving] = useState<Checkin | null>(null);
  const [talking, setTalking] = useState<Checkin | null>(null);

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

  const dialogs = (
    <>
      {removing && (
        <ConfirmDelete
          post={removing}
          onClose={() => setRemoving(null)}
          onDeleted={async () => {
            const id = removing.id;
            setRemoving(null);
            onPosts((all) => all.filter((p) => p.id !== id));
            await onChange();
          }}
        />
      )}
      {talking && (
        <Comments
          data={data}
          post={talking}
          onClose={() => setTalking(null)}
          onCount={(id, comments) => onPosts((all) => all.map((p) => (p.id === id ? { ...p, comments } : p)))}
        />
      )}
    </>
  );

  const card = (post: Checkin, { flash = false, onFlashEnd }: { flash?: boolean; onFlashEnd?: () => void } = {}) => {
    const author = member(post.userId);
    if (!author) return null;
    const open = votingOpen(post) && post.userId !== data.meId;
    const mine = post.likes.includes(data.meId) ? 1 : post.dislikes.includes(data.meId) ? -1 : 0;
    return (
      <article
        key={post.id}
        id={`checkin-${post.id}`}
        className={[post.annulled && 'annulled', flash && 'focused'].filter(Boolean).join(' ')}
        onAnimationEnd={(e) => e.target === e.currentTarget && onFlashEnd?.()}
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
      </article>
    );
  };

  return { card, dialogs, talk: setTalking, error, setError };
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
