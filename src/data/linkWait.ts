// O Supabase recusa outro link para o mesmo e-mail antes de um minuto. Aqui fica anotado quando foi o último.
const KEY = 'feira.links';
const WAIT = 60_000;
const DAY = 86_400_000;
export type LinkKind = 'recovery' | 'signup';
type Saved = Pick<Storage, 'getItem' | 'setItem'>;

const id = (kind: LinkKind, email: string) => `${kind}:${email.trim().toLowerCase()}`;
function read(storage: Saved): Record<string, number> {
  try {
    return (JSON.parse(storage.getItem(KEY) ?? '{}') as Record<string, number> | null) ?? {};
  } catch {
    return {};
  }
}

/** Quantos segundos faltam para poder pedir outro link. */
export function linkWait(kind: LinkKind, email: string, now = Date.now(), storage: Saved = localStorage) {
  const at = read(storage)[id(kind, email)];
  return at === undefined ? 0 : Math.max(0, Math.ceil((at + WAIT - now) / 1000));
}
export function markLinkSent(kind: LinkKind, email: string, now = Date.now(), storage: Saved = localStorage) {
  const recent = Object.entries(read(storage)).filter(([, at]) => now - at < DAY);
  storage.setItem(KEY, JSON.stringify({ ...Object.fromEntries(recent), [id(kind, email)]: now }));
}
