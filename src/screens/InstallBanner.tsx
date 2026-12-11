import { useEffect, useState } from 'react';

const KEY = 'gymtega.instalar-dispensado';

type InstallPrompt = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> };

// o Chrome manda o convite cedo, às vezes antes do React montar: guardado aqui desde o início
let deferred: InstallPrompt | null = null;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((fn) => fn());
window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault(); // segura a mini barra do Chrome; o botão do banner abre o pedido
  deferred = event as InstallPrompt;
  notify();
});
window.addEventListener('appinstalled', () => {
  deferred = null;
  localStorage.setItem(KEY, '1');
  notify();
});

/** Aberto como app (na tela inicial), não no navegador. */
export const installed = () =>
  matchMedia('(display-mode: standalone)').matches ||
  matchMedia('(display-mode: fullscreen)').matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true;

const ua = navigator.userAgent;
// o iPad se apresenta como Mac; o toque denuncia
const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
const android = /Android/.test(ua);

/**
 * Convite para instalar, só no navegador (nunca no app instalado) e só no celular.
 * Android: botão que abre o pedido do Chrome; sem ele (outros navegadores), explica pelo menu.
 * iPhone: o Safari não tem pedido, então explica o caminho pelo Compartilhar.
 */
export function InstallBanner() {
  const [dismissed, setDismissed] = useState(() => !!localStorage.getItem(KEY));
  const [, refresh] = useState(0);

  useEffect(() => {
    const update = () => refresh((n) => n + 1);
    listeners.add(update);
    return () => void listeners.delete(update);
  }, []);

  if (dismissed || installed() || !(ios || android)) return null;

  const close = () => {
    localStorage.setItem(KEY, '1');
    setDismissed(true);
  };

  async function install() {
    if (!deferred) return;
    const prompt = deferred;
    deferred = null; // o pedido só pode ser usado uma vez
    await prompt.prompt();
    const { outcome } = await prompt.userChoice;
    if (outcome === 'accepted') close();
    else refresh((n) => n + 1);
  }

  return (
    <aside className="install" aria-labelledby="install-title">
      <img src="./icon-192.png" alt="" />
      <div>
        <strong id="install-title">Instale o gymtega</strong>
        {ios ? (
          <p className="muted">
            Toque em <b>Compartilhar</b> <ShareIcon /> (no Safari novo, ele fica no <b>···</b>) e depois em{' '}
            <b>Adicionar à Tela de Início</b>.
          </p>
        ) : deferred ? (
          <p className="muted">Abre direto da tela inicial, em tela cheia.</p>
        ) : (
          <p className="muted">
            Toque no menu <b>⋮</b> do navegador e depois em <b>Instalar app</b> ou <b>Adicionar à tela inicial</b>.
          </p>
        )}
        {android && deferred && (
          <button className="primary" onClick={install}>Instalar app</button>
        )}
      </div>
      <button className="close" aria-label="Fechar" onClick={close}>×</button>
    </aside>
  );
}

function ShareIcon() {
  return (
    <svg className="share" viewBox="0 0 24 24" aria-label="(ícone de quadrado com seta para cima)">
      <path d="M12 3v12M8 7l4-4 4 4M7 11H5v10h14V11h-2" />
    </svg>
  );
}
