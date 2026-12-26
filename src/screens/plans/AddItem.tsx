import { useState, type FormEvent } from 'react';
import { newId } from '../../data/id';
import { alive } from '../../domain/items';
import { planItem } from '../../domain/plans';
import { parseIngredient } from '../../domain/recipes';
import type { Plan } from '../../domain/types';
import { formatMeasure } from '../../domain/units';
import { Chip } from '../../ui/parts';
import { useSession } from '../../ui/session';
import { Sheet } from '../../ui/Sheet';
import { styles } from '../../ui/styles';
import { useActions } from '../../ui/useActions';

export function AddItem({ plan, onClose }: { plan: Plan; onClose: () => void }) {
  const session = useSession();
  const actions = useActions();
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const read = text.trim() ? parseIngredient(text) : null;
  const running = alive(session.store.all('items'))
    .filter((i) => i.status !== 'tem')
    .slice(0, 6);

  function add(event: FormEvent) {
    event.preventDefault();
    try {
      if (actions.record({ planEntries: [planItem(plan, text, { id: newId() })] })) onClose();
    } catch (e) {
      setError((e as Error).message);
    }
  }

  function type(value: string) {
    setText(value);
    setError('');
  }

  return (
    <Sheet title="Adicionar avulso" onClose={onClose}>
      <form noValidate className="flex flex-col gap-3.5" onSubmit={add}>
        <input
          className={styles.input}
          aria-label="O que comprar"
          autoComplete="off"
          enterKeyHint="done"
          placeholder="Ex.: 500 g de farinha"
          value={text}
          onChange={(e) => type(e.target.value)}
        />
        {read?.name && (
          <p className="bg-sage text-sage-ink rounded-3xl px-4 py-3 text-sm" aria-live="polite">
            <strong>{read.name}</strong>
            {' · '}
            {read.quantity === null ? 'comprar 1 unidade' : formatMeasure(read.quantity, read.unit)}
          </p>
        )}
        {running.length > 0 && (
          <div className="flex flex-wrap gap-2" aria-label="Acabando ou faltando em casa" role="group">
            {running.map((i) => (
              <Chip key={i.id} onClick={() => type(i.name)}>
                {i.name}
              </Chip>
            ))}
          </div>
        )}
        <p className="text-muted text-[13px]">
          Sem quantidade, conta como comprar 1 unidade, mesmo que já tenha em casa.
        </p>
        {error && (
          <p role="alert" className="text-berry-ink font-bold">
            {error}
          </p>
        )}
        <button type="submit" className={styles.primary}>
          Adicionar à feira
        </button>
      </form>
    </Sheet>
  );
}
