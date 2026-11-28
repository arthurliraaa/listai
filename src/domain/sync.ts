// Como juntar o que está no aparelho com o que veio do servidor.
// Regra: em cada registro vale a mudança mais recente (changedAt). Exclusões viajam como deletedAt.
import type { Stamped } from './types';

export type ById<T> = Record<string, T>;
export type Pending = Record<string, true>;

const newer = (a: Stamped, b: Stamped) => Date.parse(a.changedAt) > Date.parse(b.changedAt);

/** Devolve as versões novas dos registros locais e da fila de envio, sem alterar os originais. */
export function merge<T extends Stamped>(records: ById<T>, pending: Pending, remote: T[]) {
  const out: ById<T> = { ...records };
  const still: Pending = { ...pending };
  for (const incoming of remote) {
    const local = out[incoming.id];
    if (local && still[incoming.id] && newer(local, incoming)) continue;
    out[incoming.id] = incoming;
    delete still[incoming.id];
  }
  return { records: out, pending: still };
}

/** Depois de enviar: só sai da fila o que não mudou de novo enquanto o envio acontecia. */
export function acknowledge<T extends Stamped>(records: ById<T>, pending: Pending, sent: T[]): Pending {
  const still: Pending = { ...pending };
  for (const r of sent) if (records[r.id]?.changedAt === r.changedAt) delete still[r.id];
  return still;
}
