import { useEffect, useRef } from 'react';

/**
 * Telas da foto abertas por cima do app (menu, câmera, ajuste). Juntas ocupam um passo do histórico:
 * o voltar do celular fecha elas, não o app. Devolve a função que fecha.
 */
export function usePhotoOverlay(open: boolean, onClose: () => void) {
  const closed = useRef(onClose);
  closed.current = onClose;
  const close = () => (history.state?.photo ? history.back() : closed.current());
  useEffect(() => {
    if (!open) return;
    if (!history.state?.photo) history.pushState({ ...history.state, photo: true }, '');
    const onPop = () => !history.state?.photo && closed.current();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close();
    const before = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('popstate', onPop);
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = before;
      window.removeEventListener('popstate', onPop);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);
  return close;
}
