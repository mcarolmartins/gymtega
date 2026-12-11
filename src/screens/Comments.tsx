import { useEffect, useRef, useState, type FormEvent } from 'react';
import { backend } from '../backend/index.ts';
import type { Checkin, Comment, Data } from '../types.ts';
import { Icon } from '../icons.tsx';
import { Avatar, message } from '../ui.tsx';

type Props = {
  data: Data;
  post: Checkin;
  onClose: () => void;
  /** o número de comentários do post mudou */
  onCount: (checkinId: number, count: number) => void;
};

/** "agora", "5 min", "3 h", "2 d" */
const ago = (iso: string) => {
  const minutes = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (minutes < 1) return 'agora';
  if (minutes < 60) return `${minutes} min`;
  if (minutes < 24 * 60) return `${Math.floor(minutes / 60)} h`;
  return `${Math.floor(minutes / (24 * 60))} d`;
};

/** Gaveta de comentários de um post, que sobe de baixo, com o campo para comentar no pé. */
export function Comments({ data, post, onClose, onCount }: Props) {
  const [comments, setComments] = useState<Comment[] | null>(null);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const list = useRef<HTMLOListElement>(null);

  useEffect(() => {
    backend.comments(post.id).then(
      (found) => {
        setComments(found);
        if (found.length !== post.comments) onCount(post.id, found.length);
      },
      (e) => setError(message(e)),
    );
  }, [post.id]);

  // sem rolar a página de trás enquanto a gaveta está aberta
  useEffect(() => {
    const before = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', esc);
    return () => {
      document.body.style.overflow = before;
      window.removeEventListener('keydown', esc);
    };
  }, []);

  const scrollToEnd = () => requestAnimationFrame(() => list.current?.lastElementChild?.scrollIntoView({ block: 'end' }));

  async function send(e: FormEvent) {
    e.preventDefault();
    const body = text.trim();
    if (!body || busy) return;
    setBusy(true);
    setError('');
    try {
      const created = await backend.addComment(post.id, body);
      const next = [...(comments ?? []), created];
      setComments(next);
      onCount(post.id, next.length);
      setText('');
      scrollToEnd();
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  }

  async function remove(comment: Comment) {
    setError('');
    try {
      await backend.deleteComment(comment.id);
      const next = (comments ?? []).filter((c) => c.id !== comment.id);
      setComments(next);
      onCount(post.id, next.length);
    } catch (e) {
      setError(message(e));
    }
  }

  const member = (id: string) => data.members.find((m) => m.id === id);
  const me = member(data.meId);

  return (
    <div className="ask" role="dialog" aria-modal="true" aria-labelledby="comentarios-titulo" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="sheet comments">
        <div className="grip" aria-hidden="true" />
        <h1 id="comentarios-titulo">Comentários</h1>
        <ol ref={list}>
          {comments === null && !error && (
            <li aria-busy="true" aria-label="Carregando">
              <span className="avatar skeleton" />
              <div><div className="skeleton line" /></div>
            </li>
          )}
          {comments?.length === 0 && (
            <li className="empty">
              <strong>Nenhum comentário ainda</strong>
              <span className="muted">Comece a conversa.</span>
            </li>
          )}
          {comments?.map((c) => {
            const author = member(c.userId);
            return (
              <li key={c.id}>
                {author ? <Avatar member={author} /> : <span className="avatar">?</span>}
                <div>
                  <p>
                    <strong>{author?.name ?? 'Participante'}</strong> <span className="muted">{ago(c.createdAt)}</span>
                  </p>
                  <p className="body">{c.body}</p>
                </div>
                {c.userId === data.meId && (
                  <button className="trash" onClick={() => remove(c)} aria-label="Apagar comentário">
                    <Icon name="trash" />
                  </button>
                )}
              </li>
            );
          })}
        </ol>
        {error && <p className="error">{error}</p>}
        <form onSubmit={send}>
          {me && <Avatar member={me} />}
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={post.userId === data.meId ? 'Adicione um comentário…' : `Comente no treino de ${member(post.userId)?.name ?? 'alguém'}…`}
            maxLength={500}
            enterKeyHint="send"
            aria-label="Seu comentário"
          />
          <button type="submit" disabled={busy || !text.trim()} aria-label="Enviar comentário">
            <Icon name="send" />
          </button>
        </form>
      </div>
    </div>
  );
}
