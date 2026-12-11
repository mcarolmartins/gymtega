/** O link do e-mail de "esqueci minha senha" volta para o app com o resultado no endereço. */
export type PasswordLink = 'none' | 'recovering' | 'expired';

export function readPasswordLink(): PasswordLink {
  const hash = window.location.hash;
  if (hash.includes('type=recovery')) return 'recovering';
  if (hash.includes('error_code=otp_expired') || hash.includes('error=access_denied')) return 'expired';
  return 'none';
}

/** Tira o token do endereço, para não ficar no histórico nem ser reaproveitado. */
export function clearPasswordLink() {
  history.replaceState(null, '', window.location.pathname + window.location.search);
}
