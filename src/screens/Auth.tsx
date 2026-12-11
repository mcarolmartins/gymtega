import { useState, type FormEvent } from 'react';
import { InstallBanner } from './InstallBanner.tsx';
import { backend } from '../backend/index.ts';
import { toJpeg } from '../image.ts';
import { message } from '../ui.tsx';

type Mode = 'login' | 'create' | 'forgot' | 'sent';

export function Auth({ onDone }: { onDone: () => void }) {
  const [mode, setMode] = useState<Mode>('login');
  const creating = mode === 'create';
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(
    backend.passwordLink === 'expired' ? 'Esse link expirou ou já foi usado. Peça outro em "Esqueci minha senha".' : '',
  );
  const switchTo = (next: Mode) => {
    setMode(next);
    setError('');
  };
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
      if (mode === 'forgot') {
        await backend.sendPasswordReset(email);
        setBusy(false);
        return setMode('sent');
      }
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
      {mode === 'sent' ? (
        <section className="stack">
          <h2>Confira seu e-mail</h2>
          <p className="muted">Se esse e-mail tiver conta, mandamos um link para criar uma senha nova. Olhe também o spam.</p>
          <button className="link" onClick={() => switchTo('login')}>Voltar para o login</button>
        </section>
      ) : (
      <>
      {mode === 'forgot' && (
        <p className="muted">Digite o e-mail da sua conta e mandamos um link para criar uma senha nova.</p>
      )}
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
        {mode !== 'forgot' && <input
          name="password"
          type="password"
          placeholder={creating ? 'Senha (mínimo 6 caracteres)' : 'Senha'}
          aria-label="Senha"
          autoComplete={creating ? 'new-password' : 'current-password'}
          minLength={6}
          required
        />}
        {error && <p className="error">{error}</p>}
        <button className="primary" disabled={busy}>
          {mode === 'forgot' ? (busy ? 'Enviando…' : 'Enviar link') : creating ? 'Criar conta' : 'Entrar'}
        </button>
      </form>
      {mode === 'login' && <button className="link" onClick={() => switchTo('forgot')}>Esqueci minha senha</button>}
      <button className="link" onClick={() => switchTo(mode === 'login' ? 'create' : 'login')}>
        {mode === 'login' ? 'Criar conta' : mode === 'create' ? 'Já tenho conta' : 'Voltar para o login'}
      </button>
      </>
      )}
    </main>
  );
}
