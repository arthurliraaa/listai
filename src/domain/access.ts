// Regras da entrada na conta: senha e e-mail.

/** Os símbolos que o Supabase aceita, para o app e o servidor concordarem. */
const SYMBOLS = '!@#$%^&*()_+-=[]{};\':"|<>?,./`~\\';
const RULES: { id: string; label: string; test: (password: string) => boolean }[] = [
  { id: 'length', label: '8 caracteres', test: (p) => p.length >= 8 },
  { id: 'lower', label: 'letra minúscula', test: (p) => /[a-z]/.test(p) },
  { id: 'upper', label: 'letra maiúscula', test: (p) => /[A-Z]/.test(p) },
  { id: 'number', label: 'número', test: (p) => /[0-9]/.test(p) },
  { id: 'symbol', label: 'símbolo (! @ #)', test: (p) => [...p].some((c) => SYMBOLS.includes(c)) },
];
/** O que a senha precisa ter e o que já tem. */
export const passwordRules = (password: string) =>
  RULES.map(({ id, label, test }) => ({ id, label, ok: test(password) }));

export const validEmail = (email: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

const DOMAINS =
  'gmail.com hotmail.com hotmail.com.br outlook.com outlook.com.br live.com yahoo.com yahoo.com.br icloud.com bol.com.br uol.com.br terra.com.br msn.com protonmail.com proton.me me.com aol.com gmx.com ymail.com mail.com email.com zoho.com globo.com ig.com.br r7.com'.split(
    ' ',
  );
const FIXES: Record<string, string> = {
  'gmail.com.br': 'gmail.com',
  'icloud.com.br': 'icloud.com',
  'live.com.br': 'live.com',
  'uol.com': 'uol.com.br',
  'bol.com': 'bol.com.br',
  'terra.com': 'terra.com.br',
};

/** Quantas letras separam dois textos (trocar duas vizinhas de lugar conta como uma). */
function distance(a: string, b: string): number {
  const d = Array.from({ length: a.length + 1 }, (_, i) =>
    Array.from({ length: b.length + 1 }, (_, j) => (i ? (j ? 0 : i) : j)),
  );
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++) {
      const change = d[i - 1]![j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1);
      d[i]![j] = Math.min(d[i - 1]![j]! + 1, d[i]![j - 1]! + 1, change);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1])
        d[i]![j] = Math.min(d[i]![j]!, d[i - 2]![j - 2]! + 1);
    }
  return d[a.length]![b.length]!;
}

/** Domínio parecido com um provedor conhecido (gmaill.com): devolve o e-mail corrigido, ou ''. */
export function emailTypo(email: string): string {
  const text = email.trim();
  const at = text.lastIndexOf('@');
  const domain = text.slice(at + 1).toLowerCase();
  if (at < 1 || !domain || DOMAINS.includes(domain)) return '';
  const limit = domain.length >= 11 ? 2 : 1;
  const near = DOMAINS.map((name) => ({ name, far: distance(domain, name) })).sort(
    (a, b) => a.far - b.far,
  )[0]!;
  const fixed = FIXES[domain] ?? (near.far <= limit ? near.name : '');
  return fixed && `${text.slice(0, at)}@${fixed}`;
}

/** Onde olhar quando o e-mail não chega, conforme o provedor. */
export function mailTip(email: string): string {
  const domain = email.trim().toLowerCase().split('@')[1] ?? '';
  if (/^(hotmail|outlook|live|msn)\./.test(domain))
    return 'No Outlook/Hotmail, olhe a pasta Lixo Eletrônico e a aba Outros.';
  if (/^(yahoo|ymail)\./.test(domain)) return 'No Yahoo, olhe a pasta Spam.';
  if (/^(icloud|me|mac)\./.test(domain)) return 'No iCloud, olhe a pasta Lixo Eletrônico.';
  return '';
}
