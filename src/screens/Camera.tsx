import { useEffect, useRef, useState } from 'react';

type Props = { onPhoto: (photo: ImageBitmap) => void; onClose: () => void };

/**
 * Câmera dentro do app. O aplicativo de câmera do celular toma a frente, e o Android sem memória
 * encerra o navegador nessa hora: a foto se perde. Aqui ninguém sai do app.
 */
export function Camera({ onPhoto, onClose }: Props) {
  const video = useRef<HTMLVideoElement>(null);
  const [facing, setFacing] = useState<'user' | 'environment'>('user');
  const [attempt, setAttempt] = useState(0);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<'denied' | 'failed' | null>(null);

  useEffect(() => {
    let stream: MediaStream | null = null;
    let cancelled = false;
    let timer = 0;
    const stop = (s: MediaStream) => s.getTracks().forEach((t) => t.stop());
    setReady(false);
    setError(null);
    (async () => {
      try {
        const s = await navigator.mediaDevices.getUserMedia({
          // sem pedir resolução, o celular costuma entregar uma imagem pequena
          video: { facingMode: facing, width: { ideal: 2560 }, height: { ideal: 1920 } },
          audio: false,
        });
        if (cancelled) return stop(s);
        stream = s;
        // o sistema pode tomar a câmera de volta (ligação, outro app)
        s.getVideoTracks()[0].addEventListener('ended', () => !cancelled && setError('failed'));
        const v = video.current!;
        v.srcObject = s;
        // ao ligar, o iPhone entrega a imagem com faixas dos lados: só mostra depois que estabiliza
        let dimensions = '';
        let since = 0;
        timer = window.setInterval(() => {
          if (v.readyState < 2 || !v.videoWidth) return;
          const now = `${v.videoWidth}x${v.videoHeight}`;
          if (now !== dimensions) [dimensions, since] = [now, performance.now()];
          if (performance.now() - since < 600) return;
          clearInterval(timer);
          setReady(true);
        }, 100);
      } catch (e) {
        if (!cancelled) setError(e instanceof DOMException && e.name === 'NotAllowedError' ? 'denied' : 'failed');
      }
    })();
    return () => {
      cancelled = true;
      clearInterval(timer);
      if (stream) stop(stream);
      if (video.current) video.current.srcObject = null;
    };
  }, [facing, attempt]);

  async function shoot() {
    setBusy(true);
    try {
      onPhoto(await createImageBitmap(video.current!));
    } catch {
      setError('failed');
      setBusy(false);
    }
  }

  return (
    <div className="cropper camera" role="dialog" aria-modal="true" aria-label="Tirar foto">
      <div className="stage">
        {/* fica sempre montado, para a nova tentativa ter onde ligar a câmera */}
        <video
          ref={video}
          className={[ready && !error && 'ready', facing === 'user' && 'mirror'].filter(Boolean).join(' ')}
          autoPlay
          muted
          playsInline
        />
        {error && (
          <div className="problem">
            <strong>{error === 'denied' ? 'A câmera está sem permissão' : 'Não consegui abrir a câmera'}</strong>
            {error === 'denied' ? (
              <>
                <p className="muted"><strong>Android:</strong> Chrome → ⋮ → Configurações → Configurações do site → Câmera.</p>
                <p className="muted"><strong>iPhone:</strong> Ajustes → Apps → Safari → Câmera → Permitir.</p>
              </>
            ) : (
              <p className="muted">Feche outros apps que usem a câmera. Se abriu o link pelo WhatsApp ou Instagram, abra no Chrome ou no Safari.</p>
            )}
            <p className="muted">Você também pode voltar e escolher uma foto da galeria.</p>
            <button className="primary" onClick={() => setAttempt((n) => n + 1)}>Tentar de novo</button>
          </div>
        )}
      </div>
      <footer>
        <div className="controls">
          <button className="link" onClick={onClose}>Cancelar</button>
          <button className="shutter" disabled={!ready || busy || !!error} onClick={shoot} aria-label="Tirar foto" />
          <button className="link" disabled={busy || !!error} onClick={() => setFacing(facing === 'user' ? 'environment' : 'user')}>
            Virar câmera
          </button>
        </div>
      </footer>
    </div>
  );
}
