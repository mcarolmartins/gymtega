import { useState, type FormEvent } from 'react';
import { InstallBanner } from './InstallBanner.tsx';
import { backend } from '../backend/index.ts';
import { toJpeg } from '../image.ts';
import { message } from '../ui.tsx';

export function Auth({ onDone }: { onDone: () => void }) {
  const [creating, setCreating] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [avatar, setAvatar] = useState<Blob | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const email = String(form.get('email') ?? '').trim();
    const password = String(form.get('password') ?? '');
    const name = String(form.get('name') ?? '').trim();
    setBusy(true);
    setError('');
    try {
      if (creating) await backend.signUp(email, password, name, avatar);
      else await backend.signIn(email, password);
      onDone();
    } catch (e) {
      setError(message(e));
      setBusy(false);
    }
  }

  async function pickAvatar(file: File | undefined) {
    if (!file) return;
    try {
      setAvatar(await toJpeg(await createImageBitmap(file), 256));
    } catch {
      setError('Não consegui abrir essa imagem.');
    }
  }

  return (
    <main className="auth">
      <header>
        <img src="./icon.svg" alt="" />
        <h1>gymtega</h1>
        <p className="muted">Treine ou pague o churrasco</p>
      </header>
      {backend.demo && <p className="banner">Modo demonstração: use um e-mail e uma senha inventados.</p>}
      <InstallBanner />
      <form onSubmit={submit}>
        {creating && (
          <>
            <input name="name" placeholder="Nome ou apelido" aria-label="Nome ou apelido" required maxLength={30} />
            <label className="file">
              {avatar ? 'Foto de perfil escolhida' : 'Foto de perfil (opcional)'}
              <input type="file" accept="image/*" onChange={(e) => pickAvatar(e.target.files?.[0])} />
            </label>
          </>
        )}
        <input name="email" type="email" placeholder="E-mail" aria-label="E-mail" autoComplete="email" required />
        <input
          name="password"
          type="password"
          placeholder={creating ? 'Senha (mínimo 6 caracteres)' : 'Senha'}
          aria-label="Senha"
          autoComplete={creating ? 'new-password' : 'current-password'}
          minLength={6}
          required
        />
        {error && <p className="error">{error}</p>}
        <button className="primary" disabled={busy}>{creating ? 'Criar conta' : 'Entrar'}</button>
      </form>
      <button className="link" onClick={() => { setCreating(!creating); setError(''); }}>
        {creating ? 'Já tenho conta' : 'Criar conta'}
      </button>
    </main>
  );
}
