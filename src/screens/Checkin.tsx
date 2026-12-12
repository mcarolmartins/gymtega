import { useEffect, useRef, useState } from 'react';
import { backend } from '../backend/index.ts';
import type { Crop } from '../crop.ts';
import { toJpeg } from '../image.ts';
import { earnsPoint, today } from '../scoring.ts';
import type { Data, Season } from '../types.ts';
import { message } from '../ui.tsx';
import { Cropper } from './Cropper.tsx';
import { DoneToday } from './DoneToday.tsx';
import { PreSeason } from './PreSeason.tsx';

const activities = ['Musculação', 'Corrida', 'Trilha', 'Escalada', 'Outro'];

export function Checkin({ data, season, onDone }: { data: Data; season: Season; onDone: (point: boolean) => void }) {
  const [photo, setPhoto] = useState<{ blob: Blob; url: string; source: ImageBitmap; crop: Crop } | null>(null);
  // foto aberta no ajuste; a original fica guardada para poder ajustar de novo
  const [editing, setEditing] = useState<{ source: ImageBitmap; crop?: Crop } | null>(null);
  const [activity, setActivity] = useState(activities[0]);
  const [other, setOther] = useState('');
  const [caption, setCaption] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const picker = useRef<HTMLInputElement>(null);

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
      setEditing({ source: await createImageBitmap(file) });
      setError('');
    } catch {
      setError('Não consegui abrir essa foto. Tente outra.');
    }
  }

  async function cropPhoto(source: ImageBitmap, crop: Crop) {
    const blob = await toJpeg(source, undefined, crop);
    setPhoto({ blob, url: URL.createObjectURL(blob), source, crop });
  }

  async function publish() {
    if (!photo) {
      // ainda dentro do toque no botão: o celular deixa abrir o seletor de foto
      picker.current?.click();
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
            <button disabled={busy} onClick={() => setEditing(photo)}>Ajustar foto</button>
            <button disabled={busy} onClick={() => setPhoto(null)}>Trocar foto</button>
          </div>
        </>
      ) : (
        // sem "capture": o próprio celular oferece tirar a foto ou escolher da galeria.
        // "android/allowCamera" não é um tipo real: só com "image/*" o Chrome do Android 14+
        // abre direto o seletor de fotos, sem a opção de câmera. Arquivo que não for imagem
        // cai no erro de pickPhoto.
        <label className="file upload">
          <strong>Adicionar foto</strong>
          <span>Tire na hora ou escolha da galeria</span>
          <input
            ref={picker}
            type="file"
            accept="image/*,android/allowCamera"
            onChange={(e) => {
              void pickPhoto(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
        </label>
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
      {editing && (
        <Cropper
          source={editing.source}
          initial={editing.crop}
          onUse={(crop) => cropPhoto(editing.source, crop)}
          onClose={() => setEditing(null)}
        />
      )}
    </>
  );
}
