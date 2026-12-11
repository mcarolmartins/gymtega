import { useState } from 'react';
import { enablePush, pushUndecided } from '../push.ts';
import { message } from '../ui.tsx';
import { installed } from './InstallBanner.tsx';

const KEY = 'gymtega.notificacoes-adiadas';

/** Depois de entrar, pergunta de novo mesmo que a pessoa tenha tocado em "Agora não" antes. */
export const askAgainAfterLogin = () => localStorage.removeItem(KEY);

/**
 * Pede para ativar as notificações logo depois do login, enquanto a pessoa não respondeu ao navegador.
 * Precisa de um toque: sem ele o iPhone (e vários navegadores) ignora ou esconde o pedido.
 * Só no app instalado: no navegador quem aparece é o convite para instalar.
 */
export function AskNotifications() {
  const [open, setOpen] = useState(() => installed() && pushUndecided() && !localStorage.getItem(KEY));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  if (!open) return null;

  async function allow() {
    setBusy(true);
    setError('');
    try {
      await enablePush();
      setOpen(false);
    } catch (e) {
      // bloqueou no aviso do navegador: não adianta perguntar de novo
      if (!pushUndecided()) setOpen(false);
      else setError(message(e));
    }
    setBusy(false);
  }

  function later() {
    localStorage.setItem(KEY, '1');
    setOpen(false);
  }

  return (
    <div className="ask" role="dialog" aria-modal="true" aria-labelledby="ask-title">
      <div className="sheet">
        <h1 id="ask-title">Ativar notificações?</h1>
        <p className="muted">Avisamos quando alguém fizer check-in.</p>
        <button className="primary" disabled={busy} onClick={allow}>Ativar notificações</button>
        <button className="link" disabled={busy} onClick={later}>Agora não</button>
        {error && <p className="error">{error}</p>}
      </div>
    </div>
  );
}
