import { Plus } from 'lucide-react';
import { Link, useSearchParams } from 'react-router';
import { artFor } from '../domain/catalog';
import { isoDate } from '../domain/dates';
import { alive, counts, filterItems } from '../domain/items';
import { LOCATION_IDS, LOCATION_NAMES } from '../domain/sectors';
import { Blob } from '../ui/Art';
import { Heading, Screen } from '../ui/layout';
import { Chip, EmptyState, ItemTag, itemPath, itemSummary } from '../ui/parts';
import { useSession } from '../ui/session';
import { styles } from '../ui/styles';

export function Pantry() {
  const session = useSession();
  // Os filtros ficam no endereço: voltar de um item mantém a busca.
  const [params, setParams] = useSearchParams();
  const query = params.get('q') ?? '';
  const location = params.get('local') ?? '';
  const status = params.get('status') ?? '';

  const items = session.store.all('items');
  const total = counts(items);
  const used = LOCATION_IDS.filter((id) => alive(items).some((i) => i.location === id));
  const list = filterItems(items, { query, location, status });
  const today = isoDate();

  function set(key: string, value: string) {
    setParams(
      (old) => {
        const next = new URLSearchParams(old);
        if (value) next.set(key, value);
        else next.delete(key);
        return next;
      },
      { replace: true },
    );
  }

  const statusChip = (id: string, label: string) => (
    <Chip pressed={status === id} onClick={() => set('status', status === id ? '' : id)}>
      {label}
    </Chip>
  );

  return (
    <Screen
      title="Despensa"
      nav
      header={
        <>
          <Heading title="Despensa" />
          <Link to="/novo" aria-label="Adicionar alimento" className={styles.roundPrimary}>
            <Plus aria-hidden />
          </Link>
        </>
      }
    >
      {total.total === 0 ? (
        <EmptyState title="A despensa está vazia" text="Adicione o primeiro alimento ou produto da casa.">
          <Link to="/novo" className={styles.primary}>
            Adicionar
          </Link>
        </EmptyState>
      ) : (
        <>
          <input
            type="search"
            aria-label="Buscar na despensa"
            placeholder="Buscar na despensa"
            className={styles.input}
            value={query}
            onChange={(e) => set('q', e.target.value)}
          />
          <div className="-m-0.5 flex gap-2 overflow-x-auto p-0.5 [scrollbar-width:none]">
            <Chip pressed={!location} onClick={() => set('local', '')}>
              Tudo
            </Chip>
            {used.map((id) => (
              <Chip key={id} pressed={location === id} onClick={() => set('local', id)}>
                {LOCATION_NAMES[id]}
              </Chip>
            ))}
          </div>
          <div className="-m-0.5 flex gap-2 overflow-x-auto p-0.5 [scrollbar-width:none]">
            {statusChip('repor', `Repor · ${total.acabando + total.falta}`)}
            {statusChip('acabando', `Acabando · ${total.acabando}`)}
            {statusChip('falta', `Falta · ${total.falta}`)}
          </div>
          <div className="grid grid-cols-2 gap-3 max-[340px]:grid-cols-1">
            {list.map((item) => (
              <Link
                key={item.id}
                to={itemPath(item)}
                data-testid="tile"
                className={`${styles.card} flex flex-col gap-1 px-4! py-3.5! wrap-anywhere`}
              >
                <span className="mb-1 flex items-start justify-between gap-1">
                  <Blob name={artFor(item)} size={44} />
                  <ItemTag item={item} today={today} />
                </span>
                <strong>{item.name}</strong>
                <span className="text-muted text-[13px]">{itemSummary(item)}</span>
              </Link>
            ))}
            {!list.length && <p className="text-muted col-span-full">Nada encontrado com esses filtros.</p>}
          </div>
        </>
      )}
    </Screen>
  );
}
