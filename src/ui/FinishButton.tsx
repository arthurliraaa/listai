import { useState } from 'react';
import { formatQuantity } from '../domain/items';
import { shortDate } from '../domain/dates';
import { leftovers } from '../domain/shopping';
import { useSession } from './session';
import { styles } from './styles';
import { useActions } from './useActions';

/** Finaliza a compra. Se algo comprado ainda tinha em casa, pergunta antes o que somar. */
export function FinishButton({ label }: { label: string }) {
  const session = useSession();
  const actions = useActions();
  const [asking, setAsking] = useState(false);
  const [gone, setGone] = useState<ReadonlySet<string>>(new Set());
  const old = leftovers(session.store.all('items'), session.store.all('prices'));

  function start() {
    if (!old.length) return void actions.finish();
    setGone(new Set());
    setAsking(true);
  }

  if (!asking || !old.length)
    return (
      <button type="button" className={styles.primary} onClick={start}>
        {label}
      </button>
    );

  return (
    <div role="group" aria-label="Ainda tinha em casa" className={`${styles.card} flex flex-col gap-2.5`}>
      <h2>Ainda tem o que havia em casa?</h2>
      <p className="text-muted text-sm">Os marcados somam com a compra. Desmarque o que já acabou.</p>
      <ul className="max-h-[40vh] overflow-y-auto">
        {old.map((item) => (
          <li key={item.id}>
            <label className="flex min-h-11 items-center gap-3">
              <input
                type="checkbox"
                className="size-6 shrink-0 accent-[#5e7f58]"
                checked={!gone.has(item.id)}
                onChange={(e) => {
                  const next = new Set(gone);
                  if (e.target.checked) next.delete(item.id);
                  else next.add(item.id);
                  setGone(next);
                }}
              />
              <span className="min-w-0 wrap-anywhere">
                <strong>{item.name}</strong>{' '}
                <span className="text-muted text-sm">
                  {[
                    formatQuantity(item.quantity, item.unit),
                    item.expiresOn && `vence ${shortDate(item.expiresOn)}`,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </span>
              </span>
            </label>
          </li>
        ))}
      </ul>
      <button
        type="button"
        className={styles.primary}
        onClick={() => {
          if (actions.finish(new Set(old.filter((i) => !gone.has(i.id)).map((i) => i.id)))) setAsking(false);
        }}
      >
        Confirmar e finalizar
      </button>
      <button type="button" className={styles.text} onClick={() => setAsking(false)}>
        Cancelar
      </button>
    </div>
  );
}
