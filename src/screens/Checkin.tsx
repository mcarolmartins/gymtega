import { useEffect, useState } from 'react';
import { backend } from '../backend/index.ts';
import type { Crop } from '../crop.ts';
import { openPhoto, toJpeg } from '../image.ts';
import { usePhotoOverlay } from '../overlay.ts';
import { earnsPoint, today } from '../scoring.ts';
import type { Data, Season } from '../types.ts';
import { message } from '../ui.tsx';
import { Camera } from './Camera.tsx';
import { Cropper } from './Cropper.tsx';
import { DoneToday } from './DoneToday.tsx';
import { PreSeason } from './PreSeason.tsx';

const activities = ['Musculação', 'Corrida', 'Trilha', 'Escalada', 'Outro'];

/** O que está aberto por cima do check-in: o menu, a câmera ou o ajuste da foto. */
type Step = 'source' | 'camera' | { source: ImageBitmap; crop?: Crop };

// No Android, o Chrome abre o seletor de fotos do sistema quando só se pede imagem. Pedindo imagem junto com
// outro tipo ele mostra um menu, mas sempre com a câmera do celular, que pode derrubar o app por falta de memória.
// Pedindo um tipo genérico ele abre os Arquivos, sem câmera, e de lá dá para ir à Galeria e a outros apps.
// O que não for imagem cai no erro de pickPhoto. No iPhone "image/*" já oferece fotos e arquivos.
const android = /Android/i.test(navigator.userAgent);

function PhotoFile({ label, accept, onPick }: { label: string; accept: string; onPick: (file: File | undefined) => void }) {
  return (
    <label className="file">
      {label}
      <input
        type="file"
        accept={accept}
        onChange={(e) => {
          onPick(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
    </label>
  );
}

export function Checkin({ data, season, onDone }: { data: Data; season: Season; onDone: (point: boolean) => void }) {
  // a original fica guardada para poder ajustar de novo
  const [photo, setPhoto] = useState<{ blob: Blob; url: string; source: ImageBitmap; crop: Crop } | null>(null);
  const [step, setStep] = useState<Step | null>(null);
  const closeStep = usePhotoOverlay(step !== null, () => setStep(null));
  const [activity, setActivity] = useState(activities[0]);
  const [other, setOther] = useState('');
  const [caption, setCaption] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => () => { if (photo) URL.revokeObjectURL(photo.url); }, [photo]);

  const done = data.checkins.some(
    (c) => c.userId === data.meId && c.seasonId === season.id && c.day === today() && !c.annulled,
  );

  if (done && !season.closedAt) {
    return (
      <>
        <h1>Check-in de hoje</h1>
        <DoneToday day={today()} honor={!earnsPoint(data.checkins, data.meId, season.id, today())} />
      </>
    );
  }

  if (season.closedAt || today() < season.startsOn) {
    return (
      <>
        <h1>Check-in de hoje</h1>
        {season.closedAt ? <p>A temporada está encerrada. Aguarde a próxima.</p> : <PreSeason startsOn={season.startsOn} />}
      </>
    );
  }

  const name = activity === 'Outro' ? other.trim() : activity;

  async function pickPhoto(file: File | undefined) {
    if (!file) return;
    try {
      const source = await openPhoto(file);
      setStep({ source });
      setError('');
    } catch {
      closeStep();
      setError('Não consegui abrir essa foto. Tente outra.');
    }
  }

  async function cropPhoto(source: ImageBitmap, crop: Crop) {
    const blob = await toJpeg(source, undefined, crop);
    setPhoto({ blob, url: URL.createObjectURL(blob), source, crop });
  }

  function changePhoto() {
    photo?.source.close();
    setPhoto(null);
    setStep('source');
  }

  async function publish() {
    if (!photo) {
      setStep('source');
      return setError('Falta a foto: tire na hora ou escolha da galeria.');
    }
    if (!name) return setError('Escreva qual foi a atividade.');
    setBusy(true);
    setError('');
    const point = earnsPoint(data.checkins, data.meId, season.id, today());
    try {
      await backend.createCheckin({ seasonId: season.id, activity: name, caption: caption.trim(), photo: photo.blob });
      onDone(point);
    } catch (e) {
      setError(message(e));
      setBusy(false);
    }
  }

  return (
    <>
      <h1>Check-in de hoje</h1>
      {photo ? (
        <>
          <img className="photo" src={photo.url} alt="Foto do seu treino" />
          <div className="row">
            <button disabled={busy} onClick={() => setStep(photo)}>Ajustar foto</button>
            <button disabled={busy} onClick={changePhoto}>Trocar foto</button>
          </div>
        </>
      ) : (
        <button className="file upload" onClick={() => setStep('source')}>
          <strong>Adicionar foto</strong>
          <span>Tire na hora ou escolha da galeria</span>
        </button>
      )}
      <div className="chips">
        {activities.map((a) => (
          <button key={a} className={a === activity ? 'on' : ''} aria-pressed={a === activity} onClick={() => setActivity(a)}>
            {a}
          </button>
        ))}
      </div>
      {activity === 'Outro' && (
        <input value={other} onChange={(e) => setOther(e.target.value)} placeholder="Qual atividade?" aria-label="Qual atividade?" maxLength={40} />
      )}
      <input value={caption} onChange={(e) => setCaption(e.target.value)} placeholder="Legenda (opcional)" aria-label="Legenda" maxLength={200} />
      {error && <p className="error">{error}</p>}
      <button className="primary" disabled={busy} onClick={publish}>{busy ? 'Publicando…' : 'Publicar'}</button>
      {step === 'source' && (
        <div className="ask" role="dialog" aria-modal="true" aria-labelledby="foto-titulo" onClick={(e) => e.target === e.currentTarget && closeStep()}>
          <div className="sheet">
            <h1 id="foto-titulo">Adicionar foto</h1>
            <button className="primary" onClick={() => setStep('camera')}>Tirar foto</button>
            <PhotoFile label={android ? 'Fotos do celular' : 'Escolher da galeria'} accept="image/*" onPick={pickPhoto} />
            {android && <PhotoFile label="Galeria ou arquivos" accept="application/octet-stream" onPick={pickPhoto} />}
            <button className="link" onClick={closeStep}>Cancelar</button>
          </div>
        </div>
      )}
      {step === 'camera' && <Camera onPhoto={(source) => { setStep({ source }); setError(''); }} onClose={closeStep} />}
      {step && typeof step === 'object' && (
        <Cropper
          source={step.source}
          initial={step.crop}
          onUse={(crop) => cropPhoto(step.source, crop)}
          onClose={closeStep}
        />
      )}
    </>
  );
}
