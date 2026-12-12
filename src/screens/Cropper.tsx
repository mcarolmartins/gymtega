import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent } from 'react';
import { fullCrop, MAX_ZOOM, pan, zoomOf, zoomTo, type Crop } from '../crop.ts';

// a prévia não precisa da foto inteira da câmera: assim o arrasto fica leve
const PREVIEW = 2048;

type Props = {
  source: ImageBitmap;
  /** recorte já feito antes, para continuar dele */
  initial?: Crop;
  /** gera a foto; se der errado, o editor continua aberto com o erro */
  onUse: (crop: Crop) => Promise<void>;
  onClose: () => void;
};

/** Ajuste da foto em tela cheia: o quadro é o mesmo quadrado do feed, e a foto se move por trás dele. */
export function Cropper({ source, initial, onUse, onClose }: Props) {
  const [crop, setCrop] = useState<Crop>(() => initial ?? fullCrop(source));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const stage = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const preview = useRef<HTMLCanvasElement>(null);
  const zoom = zoomOf(crop, source);

  useEffect(() => {
    const canvas = preview.current!;
    const scale = Math.min(1, PREVIEW / Math.max(source.width, source.height));
    canvas.width = Math.max(1, Math.round(source.width * scale));
    canvas.height = Math.max(1, Math.round(source.height * scale));
    canvas.getContext('2d')!.drawImage(source, 0, 0, canvas.width, canvas.height);
  }, [source]);

  // o editor ocupa um passo do histórico: o voltar do celular cancela o ajuste, não fecha o app
  const close = () => (history.state?.crop ? history.back() : onClose());
  const closed = useRef(onClose);
  closed.current = onClose;
  useEffect(() => {
    if (!history.state?.crop) history.pushState({ ...history.state, crop: true }, '');
    const onPop = () => !history.state?.crop && closed.current();
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && close();
    const before = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('popstate', onPop);
    window.addEventListener('keydown', esc);
    return () => {
      document.body.style.overflow = before;
      window.removeEventListener('popstate', onPop);
      window.removeEventListener('keydown', esc);
    };
  }, []);

  /** Ponto da tela em frações do quadro. */
  const inFrame = (x: number, y: number) => {
    const box = frame.current!.getBoundingClientRect();
    return { x: (x - box.left) / box.width, y: (y - box.top) / box.height };
  };

  // roda do mouse: ouvinte direto, porque o do React não deixa impedir a rolagem
  useEffect(() => {
    const el = stage.current!;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const at = inFrame(e.clientX, e.clientY);
      setCrop((c) => zoomTo(c, zoomOf(c, source) * Math.exp(-e.deltaY * 0.002), source, at.x, at.y));
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [source]);

  // um dedo arrasta; dois dedos arrastam e dão zoom em torno do ponto entre eles
  const fingers = useRef(new Map<number, { x: number; y: number }>());
  const grip = () => {
    const [a, b = a] = [...fingers.current.values()];
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, gap: Math.hypot(a.x - b.x, a.y - b.y) };
  };
  const onDown = (e: ReactPointerEvent) => {
    if (busy || fingers.current.size === 2) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    fingers.current.set(e.pointerId, inFrame(e.clientX, e.clientY));
  };
  const onMove = (e: ReactPointerEvent) => {
    if (busy || !fingers.current.has(e.pointerId)) return;
    const from = grip();
    fingers.current.set(e.pointerId, inFrame(e.clientX, e.clientY));
    const to = grip();
    setCrop((c) => {
      const zoomed = from.gap && to.gap ? zoomTo(c, (zoomOf(c, source) * to.gap) / from.gap, source, from.x, from.y) : c;
      return pan(zoomed, to.x - from.x, to.y - from.y, source);
    });
  };
  const onUp = (e: ReactPointerEvent) => fingers.current.delete(e.pointerId);

  const onKey = (e: ReactKeyboardEvent) => {
    const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!step || busy) return;
    e.preventDefault();
    setCrop((c) => pan(c, step[0] * 0.03, step[1] * 0.03, source));
  };

  async function use() {
    setBusy(true);
    setError('');
    try {
      await onUse(crop);
      close();
    } catch {
      setError('Não consegui recortar essa foto. Tente outra.');
      setBusy(false);
    }
  }

  const percent = (value: number) => `${(value / crop.side) * 100}%`;

  return (
    <div className="cropper" role="dialog" aria-modal="true" aria-labelledby="ajustar-titulo">
      <header>
        <h1 id="ajustar-titulo">Ajustar foto</h1>
        <p className="muted">O que estiver no quadro é o que aparece no feed.</p>
      </header>
      <div ref={stage} className="stage" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
        <div ref={frame} className="frame" tabIndex={0} role="group" aria-label="Foto: arraste ou use as setas para mover" onKeyDown={onKey}>
          <canvas
            ref={preview}
            style={{ width: percent(source.width), height: percent(source.height), left: percent(-crop.x), top: percent(-crop.y) }}
          />
          <div className="mask" />
        </div>
      </div>
      <footer>
        <label>
          Zoom
          <input
            type="range"
            min={1}
            max={MAX_ZOOM}
            step={0.01}
            value={zoom}
            disabled={busy}
            onChange={(e) => {
              const next = Number(e.target.value);
              setCrop((c) => zoomTo(c, next, source));
            }}
          />
        </label>
        {error && <p className="error">{error}</p>}
        <div className="row">
          <button disabled={busy} onClick={close}>Cancelar</button>
          <button className="primary" disabled={busy} onClick={use}>{busy ? 'Recortando…' : 'Usar foto'}</button>
        </div>
      </footer>
    </div>
  );
}
