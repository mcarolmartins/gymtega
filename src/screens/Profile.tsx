import { useState } from 'react';
import { backend } from '../backend/index.ts';
import { toJpeg } from '../image.ts';
import { disablePush } from '../push.ts';
import { ranking } from '../scoring.ts';
import type { Data, Season } from '../types.ts';
import { Avatar, message } from '../ui.tsx';
import { Notifications } from './Notifications.tsx';

// definidos no vite.config.ts na hora da montagem
const builtAt = new Date(import.meta.env.VITE_BUILT_AT);
const version = `${import.meta.env.VITE_COMMIT} · ${builtAt.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}`;

export type Section = 'rules' | 'season' | 'approvals' | 'password';

type Props = { data: Data; season: Season | undefined; onOpen: (section: Section) => void; onCalendar: () => void; onChange: () => Promise<void> };

export function Profile({ data, season, onOpen, onCalendar, onChange }: Props) {
  const me = data.members.find((m) => m.id === data.meId);
  const [name, setName] = useState(me?.name ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  if (!me) return null;
  const row = season && ranking(data.members, data.checkins, season).find((r) => r.member.id === me.id);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError('');
    try {
      await action();
      await onChange();
    } catch (e) {
      setError(message(e));
    }
    setBusy(false);
  }

  const changePhoto = (file: File | undefined) =>
    file && run(async () => backend.updateProfile({ avatar: await toJpeg(await createImageBitmap(file), 512) }));

  const renamed = name.trim() !== '' && name.trim() !== me.name;

  return (
    <>
      <h1>Perfil</h1>
      <div className="profile">
        <Avatar member={me} />
        <label className="file">
          {busy ? 'Salvando…' : 'Trocar foto'}
          <input
            type="file"
            accept="image/*"
            disabled={busy}
            onChange={(e) => {
              void changePhoto(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
        </label>
      </div>
      <input value={name} onChange={(e) => setName(e.target.value)} aria-label="Nome ou apelido" placeholder="Nome ou apelido" maxLength={30} />
      {renamed && (
        <button className="primary" disabled={busy} onClick={() => run(() => backend.updateProfile({ name: name.trim() }))}>
          Salvar nome
        </button>
      )}
      {error && <p className="error">{error}</p>}

      <div className="row">
        <section className="stat"><strong>{row?.points ?? 0}</strong><span className="muted">pontos</span></section>
        <section className="stat"><strong>{row?.streak ?? 0}</strong><span className="muted">maior sequência</span></section>
      </div>

      <button className="item" onClick={onCalendar}>Meu calendário de treinos <span>›</span></button>

      <h2>Notificações</h2>
      <Notifications />

      <button className="item" onClick={() => onOpen('rules')}>Regras e desempate <span>›</span></button>
      <button className="item" onClick={() => onOpen('season')}>Temporada e campeões <span>›</span></button>
      {me.isAdmin && (
        <button className="item" onClick={() => onOpen('approvals')}>
          Novos participantes{data.pending.length ? ` (${data.pending.length})` : ''} <span>›</span>
        </button>
      )}
      <button className="item" onClick={() => onOpen('password')}>Trocar senha <span>›</span></button>
      <button
        className="link"
        onClick={() => run(async () => {
          // quem sai da conta para de receber avisos neste aparelho
          await disablePush().catch(() => {});
          await backend.signOut();
        })}
      >
        Sair da conta
      </button>
      <p className="muted version">Versão {version}</p>
    </>
  );
}
