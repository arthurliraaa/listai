import { useState } from 'react';
import { addDays, isValidDate, isoDate, shortDate } from '../domain/dates';
import { formatQuantity } from '../domain/items';
import { leftovers, withoutExpiry } from '../domain/shopping';
import { Chip } from './parts';
import { useSession } from './session';
import { styles } from './styles';
import { useActions } from './useActions';

const QUICK = [
  { days: 3, name: '3 dias' },
  { days: 7, name: '1 semana' },
];

/** Validade de um item recém-comprado, em um toque. */
function ExpiryChoice({
  name,
  value,
  onChange,
}: {
  name: string;
  value: string | undefined;
  onChange: (date: string) => void;
}) {
  const [other, setOther] = useState(false);
  const today = isoDate();
  return (
    <li
      role="group"
      aria-label={`Validade: ${name}`}
      className="border-line flex flex-col gap-1.5 border-b py-2.5 last:border-b-0"
    >
      <span className="flex justify-between gap-2.5">
        <strong className="min-w-0 wrap-anywhere">{name}</strong>
        {value && <span className="text-muted shrink-0 text-sm">vence {shortDate(value)}</span>}
      </span>
      <div className="flex flex-wrap gap-2">
        {QUICK.map(({ days, name: label }) => {
          const date = addDays(today, days);
          const pressed = !other && value === date;
          return (
            <Chip
              key={days}
              pressed={pressed}
              onClick={() => {
                setOther(false);
                onChange(pressed ? '' : date);
              }}
            >
              {label}
            </Chip>
          );
        })}
        <Chip
          pressed={other}
          onClick={() => {
            setOther(!other);
            onChange('');
          }}
        >
          Outra data
        </Chip>
      </div>
      {other && (
        <input
          type="date"
          aria-label={`Data de validade: ${name}`}
          className={styles.input}
          onChange={(e) => onChange(isValidDate(e.target.value) ? e.target.value : '')}
        />
      )}
    </li>
  );
}

/**
 * Finaliza a compra. Antes, só quando faz sentido, pergunta o que ainda havia em casa e a validade do que
 * estraga rápido.
 */
export function FinishButton({ label }: { label: string }) {
  const session = useSession();
  const actions = useActions();
  const [step, setStep] = useState<'idle' | 'left' | 'expiry'>('idle');
  const [gone, setGone] = useState<ReadonlySet<string>>(new Set());
  const [expires, setExpires] = useState<ReadonlyMap<string, string>>(new Map());
  const items = session.store.all('items');
  const prices = session.store.all('prices');
  const old = leftovers(items, prices);
  const fresh = withoutExpiry(items, prices);

  function finish() {
    if (actions.finish(new Set(old.filter((i) => !gone.has(i.id)).map((i) => i.id)), expires))
      setStep('idle');
  }
  function start() {
    setGone(new Set());
    setExpires(new Map());
    if (old.length) setStep('left');
    else if (fresh.length) setStep('expiry');
    else finish();
  }

  const cancel = (
    <button type="button" className={styles.text} onClick={() => setStep('idle')}>
      Cancelar
    </button>
  );

  if (step === 'left' && old.length)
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
                  className="check size-6"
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
          onClick={() => (fresh.length ? setStep('expiry') : finish())}
        >
          {fresh.length ? 'Continuar' : 'Confirmar e finalizar'}
        </button>
        {cancel}
      </div>
    );

  if (step === 'expiry' && fresh.length)
    return (
      <div role="group" aria-label="Validade da compra" className={`${styles.card} flex flex-col gap-2.5`}>
        <h2>Quando vence?</h2>
        <p className="text-muted text-sm">Só o que estraga rápido. Informe o que quiser ser avisado.</p>
        <ul className="max-h-[40vh] overflow-y-auto">
          {fresh.map((item) => (
            <ExpiryChoice
              key={item.id}
              name={item.name}
              value={expires.get(item.id)}
              onChange={(date) => {
                const next = new Map(expires);
                if (date) next.set(item.id, date);
                else next.delete(item.id);
                setExpires(next);
              }}
            />
          ))}
        </ul>
        <button type="button" className={styles.primary} onClick={finish}>
          {expires.size ? 'Finalizar' : 'Finalizar sem validade'}
        </button>
        {cancel}
      </div>
    );

  return (
    <button type="button" className={styles.primary} onClick={start}>
      {label}
    </button>
  );
}
