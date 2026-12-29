import { useState } from 'react';
import { newId } from '../data/id';
import { guess } from '../domain/catalog';
import { createItem, findByName } from '../domain/items';
import { STARTER } from '../domain/suggest';
import { Chip } from './parts';
import { useSession } from './session';
import { styles } from './styles';
import { plural } from './syncText';
import { useActions } from './useActions';

/** Primeiro acesso: marcar o que a casa costuma ter e guardar tudo de uma vez. */
export function StarterPicker() {
  const actions = useActions();
  const session = useSession();
  const items = session.store.all('items');
  const missing = STARTER.filter((name) => !findByName(items, name));
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set());

  function toggle(name: string) {
    const next = new Set(picked);
    if (!next.delete(name)) next.add(name);
    setPicked(next);
  }

  function save() {
    const items = [...picked].map((name) => {
      const hint = guess(name);
      return createItem(
        { name, ...(hint && { sector: hint.sector, location: hint.location }) },
        { id: newId() },
      );
    });
    setPicked(new Set());
    if (actions.apply({ items }, `${plural(items.length, 'item guardado', 'itens guardados')} na despensa.`))
      session.track('adicionou');
  }

  return (
    <section aria-label="Itens comuns" className="flex flex-col gap-2.5">
      <h2>Adicione rápido</h2>
      <p className="text-muted text-sm">Marque o que vocês têm em casa e guarde tudo de uma vez.</p>
      <div className="flex flex-wrap gap-2">
        {missing.map((name) => (
          <Chip key={name} pressed={picked.has(name)} onClick={() => toggle(name)}>
            {name}
          </Chip>
        ))}
      </div>
      {picked.size > 0 && (
        <button type="button" className={`${styles.primary} sticky bottom-0`} onClick={save}>
          {`Guardar ${plural(picked.size, 'item', 'itens')}`}
        </button>
      )}
    </section>
  );
}
