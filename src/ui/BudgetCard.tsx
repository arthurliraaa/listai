// Limite de gasto do mês: quanto já foi, quanto resta e se a lista de agora cabe.
import { useState, type FormEvent } from 'react';
import { newId } from '../data/id';
import { currentBudget, setBudget } from '../domain/budget';
import { isoDate, monthName } from '../domain/dates';
import { formatMoney, priceText } from '../domain/money';
import { useForecast } from './ForecastCard';
import { useSession } from './session';
import { styles } from './styles';
import { useActions } from './useActions';

export function BudgetCard({ spent }: { spent: number }) {
  const session = useSession();
  const { apply } = useActions();
  const { total: list } = useForecast();
  const limit = currentBudget(session.store.all('budgets'));
  const [draft, setDraft] = useState<string | null>(null); // null: não está editando
  const [error, setError] = useState('');

  function save(event: FormEvent) {
    event.preventDefault();
    try {
      const budget = setBudget(session.store.all('budgets'), draft!, { id: newId() });
      if (
        apply({ budgets: [budget] }, budget.limitCents ? 'Limite do mês salvo.' : 'Limite do mês retirado.')
      )
        setDraft(null);
    } catch (e) {
      setError((e as Error).message);
    }
  }

  const open = () => {
    setError('');
    setDraft(limit ? priceText(limit) : '');
  };

  if (draft !== null)
    return (
      <form noValidate className={`${styles.card} flex flex-col gap-2`} onSubmit={save}>
        <label htmlFor="limite" className={styles.label}>
          Limite de gasto do mês (R$)
        </label>
        <input
          id="limite"
          className={styles.input}
          inputMode="decimal"
          autoComplete="off"
          placeholder="Ex.: 800,00. Vazio tira o limite"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
        />
        {error && (
          <p role="alert" className="text-berry-ink text-sm font-bold">
            {error}
          </p>
        )}
        <button type="submit" className={styles.primary}>
          Salvar limite
        </button>
        <button type="button" className={styles.text} onClick={() => setDraft(null)}>
          Cancelar
        </button>
      </form>
    );

  if (!limit)
    return (
      <button
        type="button"
        className={`${styles.card} press flex min-h-14 items-center text-left`}
        onClick={open}
      >
        <span className="flex-1 text-sm">Quer um limite de gasto para o mês?</span>
        <strong className="text-accent text-sm">Definir</strong>
      </button>
    );

  const left = limit - spent;
  const after = left - list;
  return (
    <section aria-label="Limite do mês" className={`${styles.card} flex flex-col gap-2`}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex flex-col">
          <h2 className="text-muted font-sans text-sm! font-bold">Limite de {monthName(isoDate())}</h2>
          <strong className={`font-display text-2xl ${left < 0 ? 'text-berry-ink' : ''}`}>
            {left < 0 ? `Passou ${formatMoney(-left)}` : `Restam ${formatMoney(left)}`}
          </strong>
        </div>
        <button type="button" className={`${styles.text} -mt-1 -mr-3`} onClick={open}>
          Mudar
        </button>
      </div>
      <div aria-hidden className="bg-line h-2.5 overflow-hidden rounded-full">
        <span
          className={`block h-full rounded-full ${left < 0 ? 'bg-berry-ink' : 'bg-accent'}`}
          style={{ width: `${Math.min((spent / limit) * 100, 100)}%` }}
        />
      </div>
      <p className="text-muted text-sm">
        {formatMoney(spent)} de {formatMoney(limit)}
      </p>
      {list > 0 && left >= 0 && (
        <p className={`text-sm font-bold ${after < 0 ? 'text-berry-ink' : ''}`}>
          {after < 0
            ? `Com a lista de agora (${formatMoney(list)}), passa ${formatMoney(-after)}.`
            : `Com a lista de agora (${formatMoney(list)}), sobram ${formatMoney(after)}.`}
        </p>
      )}
    </section>
  );
}
