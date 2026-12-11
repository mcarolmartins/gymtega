import { useState, type FormEvent } from 'react';
import { backend } from '../backend/index.ts';
import { message } from '../ui.tsx';

/** Usada pelo link do e-mail e pelo "Trocar senha" do Perfil. */
export function NewPassword({ fromEmail, onDone }: { fromEmail: boolean; onDone: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const password = String(form.get('password') ?? '');
    if (password !== String(form.get('again') ?? '')) return setError('As senhas não são iguais.');
    setBusy(true);
    setError('');
    try {
      await backend.updatePassword(password);
      setSaved(true);
    } catch (e) {
      setError(message(e));
    }
    setBusy(false);
  }

  if (saved) {
    return (
      <section className="stack">
        <h1>Senha trocada!</h1>
        {fromEmail && <p className="muted">Se você usa o app pelo ícone, abra ele e entre com a senha nova.</p>}
        <button className="primary" onClick={onDone}>{fromEmail ? 'Continuar aqui' : 'Voltar ao perfil'}</button>
      </section>
    );
  }

  return (
    <form onSubmit={submit}>
      <h1>{fromEmail ? 'Crie uma senha nova' : 'Trocar senha'}</h1>
      <input name="password" type="password" placeholder="Senha nova (mínimo 6 caracteres)" aria-label="Senha nova" autoComplete="new-password" minLength={6} required />
      <input name="again" type="password" placeholder="Repita a senha nova" aria-label="Repita a senha nova" autoComplete="new-password" minLength={6} required />
      {error && <p className="error">{error}</p>}
      <button className="primary" disabled={busy}>{busy ? 'Salvando…' : 'Salvar senha'}</button>
    </form>
  );
}
