// O convite que veio no link precisa sobreviver ao cadastro e à confirmação do e-mail.
const KEY = 'feira.convite';

export function captureInvite() {
  const url = new URL(location.href);
  const code = url.searchParams.get('convite');
  if (code === null) return;
  if (/^[A-Z0-9]{6,16}$/i.test(code)) localStorage.setItem(KEY, code.toUpperCase());
  url.searchParams.delete('convite');
  history.replaceState(null, '', url);
}

export const savedInvite = () => localStorage.getItem(KEY) ?? '';
export const forgetInvite = () => localStorage.removeItem(KEY);
