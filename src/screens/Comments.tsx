import { useEffect, useRef, useState, type FormEvent, type PointerEvent as ReactPointerEvent } from 'react';
import { backend } from '../backend/index.ts';
import type { Checkin, Comment, Data } from '../types.ts';
import { Icon } from '../icons.tsx';
import { toWholeJpeg } from '../image.ts';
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
  const [image, setImage] = useState<{ blob: Blob; url: string } | null>(null);
  const [preparing, setPreparing] = useState(false);
  const [urls, setUrls] = useState<Record<string, string>>({});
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

  const missing = (comments ?? []).flatMap((c) => (c.imagePath && !urls[c.imagePath] ? [c.imagePath] : []));
  const missingKey = missing.join();
  useEffect(() => {
    if (!missing.length) return;
    backend.photoUrls(missing).then(
      (found) => setUrls((u) => ({ ...u, ...found })),
      (e) => setError(message(e)),
    );
  }, [missingKey]);

  useEffect(() => () => { if (image) URL.revokeObjectURL(image.url); }, [image]);

  async function attach(file: File | undefined) {
    if (!file) return;
    setPreparing(true);
    setError('');
    try {
      const blob = await toWholeJpeg(file);
      setImage({ blob, url: URL.createObjectURL(blob) });
    } catch {
      setError('Não consegui abrir essa imagem. Tente outra.');
    } finally {
      setPreparing(false);
    }
  }

  const sheet = useRef<HTMLDivElement>(null);
  const backdrop = useRef<HTMLDivElement>(null);
  const leaving = useRef(false);

  /** Desce a gaveta (de onde ela estiver) e só então tira da tela. */
  const slideOut = () => {
    if (leaving.current) return;
    leaving.current = true;
    const s = sheet.current;
    const b = backdrop.current;
    if (!s || !b || matchMedia('(prefers-reduced-motion: reduce)').matches) return onClose();
    s.style.transition = 'transform 0.22s ease-in';
    s.style.transform = 'translateY(100%)';
    b.style.transition = 'background-color 0.22s ease-in';
    b.style.backgroundColor = 'transparent';
    setTimeout(onClose, 220);
  };

  // a gaveta ocupa um passo do histórico: o voltar do celular fecha ela, não o app
  const close = () => (history.state?.comments ? history.back() : slideOut());
  useEffect(() => {
    if (!history.state?.comments) history.pushState({ ...history.state, comments: post.id }, '');
    const onPop = () => !history.state?.comments && slideOut();
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  // sem rolar a página de trás enquanto a gaveta está aberta
  useEffect(() => {
    const before = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && close();
    window.addEventListener('keydown', esc);
    return () => {
      document.body.style.overflow = before;
      window.removeEventListener('keydown', esc);
    };
  }, []);

  // puxar pelo topo para baixo fecha; soltar antes da metade do caminho volta
  const drag = useRef<{ y: number; t: number; dy: number } | null>(null);
  const onDown = (e: ReactPointerEvent) => {
    if (leaving.current) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { y: e.clientY, t: e.timeStamp, dy: 0 };
    if (sheet.current) sheet.current.style.transition = 'none';
  };
  const onMove = (e: ReactPointerEvent) => {
    const d = drag.current;
    const s = sheet.current;
    if (!d || !s) return;
    d.dy = Math.max(0, e.clientY - d.y);
    s.style.transform = `translateY(${d.dy}px)`;
    if (backdrop.current) {
      const fade = 1 - Math.min(1, d.dy / s.offsetHeight);
      backdrop.current.style.backgroundColor = `rgb(0 0 0 / ${0.55 * fade})`;
    }
  };
  const onUp = (e: ReactPointerEvent) => {
    const d = drag.current;
    const s = sheet.current;
    drag.current = null;
    if (!d || !s) return;
    const speed = d.dy / Math.max(1, e.timeStamp - d.t);
    if (d.dy > s.offsetHeight / 3 || (d.dy > 30 && speed > 0.5)) return close();
    s.style.transition = 'transform 0.2s ease-out';
    s.style.transform = '';
    if (backdrop.current) backdrop.current.style.backgroundColor = '';
  };

  const scrollToEnd = () => requestAnimationFrame(() => list.current?.lastElementChild?.scrollIntoView({ block: 'end' }));

  // a imagem só tem altura depois de carregar: rola de novo para a recém-enviada aparecer inteira
  const justSent = useRef<number | null>(null);

  async function send(e: FormEvent) {
    e.preventDefault();
    const body = text.trim();
    if ((!body && !image) || busy || preparing) return;
    setBusy(true);
    setError('');
    try {
      const created = await backend.addComment(post.id, body, image?.blob);
      justSent.current = created.id;
      const next = [...(comments ?? []), created];
      setComments(next);
      onCount(post.id, next.length);
      setText('');
      setImage(null);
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
    <div ref={backdrop} className="ask" role="dialog" aria-modal="true" aria-labelledby="comentarios-titulo" onClick={(e) => e.target === e.currentTarget && close()}>
      <div ref={sheet} className="sheet comments">
        <div className="handle" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
          <div className="grip" aria-hidden="true" />
          <h1 id="comentarios-titulo">Comentários</h1>
        </div>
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
                  {c.body && <p className="body">{c.body}</p>}
                  {c.imagePath &&
                    (urls[c.imagePath] ? (
                      <img
                        className="attached"
                        src={urls[c.imagePath]}
                        alt={`Imagem enviada por ${author?.name ?? 'participante'}`}
                        onLoad={() => {
                          if (justSent.current !== c.id) return;
                          justSent.current = null;
                          scrollToEnd();
                        }}
                      />
                    ) : (
                      <div className="attached skeleton" />
                    ))}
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
        {(image || preparing) && (
          <div className="attachment">
            {image && !preparing ? <img src={image.url} alt="Imagem escolhida" /> : <div className="skeleton" aria-label="Preparando a imagem" />}
            {image && (
              <button disabled={busy || preparing} onClick={() => setImage(null)} aria-label="Remover imagem">
                <Icon name="close" />
              </button>
            )}
          </div>
        )}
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
          <label className="attach">
            <Icon name="image" />
            {/* image/* puro: no Android abre direto o seletor de fotos */}
            <input
              type="file"
              accept="image/*"
              aria-label="Anexar imagem"
              disabled={busy || preparing}
              onChange={(e) => {
                void attach(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
          </label>
          <button type="submit" disabled={busy || preparing || (!text.trim() && !image)} aria-label="Enviar comentário">
            <Icon name="send" />
          </button>
        </form>
      </div>
    </div>
  );
}
