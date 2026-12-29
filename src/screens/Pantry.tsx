import { ChevronDown, Plus } from 'lucide-react';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { artFor } from '../domain/catalog';
import { isoDate } from '../domain/dates';
import { alive, counts, expiryAlerts, filterItems } from '../domain/items';
import { LOCATION_IDS, LOCATION_NAMES } from '../domain/sectors';
import { Blob } from '../ui/Art';
import { Heading, Screen } from '../ui/layout';
import { StarterPicker } from '../ui/StarterPicker';
import { Sheet } from '../ui/Sheet';
import { useActions } from '../ui/useActions';
import { Chip, EmptyState, ItemTag, STATUS_OPTIONS, Segmented, itemPath, itemSummary } from '../ui/parts';
import { useSession } from '../ui/session';
import { styles } from '../ui/styles';

const EXPIRING = 'vencendo';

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
  const today = isoDate();
  const expiring = expiryAlerts(items, today);
  const byExpiry = status === EXPIRING;
  const list = filterItems(byExpiry ? expiring : items, { query, location, status: byExpiry ? '' : status });
  if (byExpiry) list.sort((a, b) => (a.expiresOn ?? '').localeCompare(b.expiresOn ?? ''));

  const actions = useActions();
  const [changing, setChanging] = useState<string | null>(null);
  const item = changing && alive(items).find((i) => i.id === changing);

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

  return (
    <Screen
      title="Despensa"
      nav
      wide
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
          <StarterPicker />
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
          <div className="-m-0.5 flex gap-2 overflow-x-auto p-0.5 [scrollbar-width:none] lg:flex-wrap">
            <Chip
              pressed={status !== '' && !byExpiry}
              onClick={() => set('status', status && !byExpiry ? '' : 'repor')}
            >
              {`Repor · ${total.acabando + total.falta}`}
            </Chip>
            {(expiring.length > 0 || byExpiry) && (
              <Chip pressed={byExpiry} onClick={() => set('status', byExpiry ? '' : EXPIRING)}>
                {`Vencendo · ${expiring.length}`}
              </Chip>
            )}
            <Chip pressed={!location} onClick={() => set('local', '')}>
              Tudo
            </Chip>
            {used.map((id) => (
              <Chip key={id} pressed={location === id} onClick={() => set('local', id)}>
                {LOCATION_NAMES[id]}
              </Chip>
            ))}
          </div>
          <div className="stagger grid grid-cols-2 gap-3 max-[340px]:grid-cols-1 lg:grid-cols-[repeat(auto-fill,minmax(12.5rem,1fr))]">
            {list.map((item) => (
              <div
                key={item.id}
                data-testid="tile"
                className={`${styles.card} lift relative flex flex-col gap-1 px-4! py-3.5! wrap-anywhere`}
              >
                <span className="mb-1 flex items-start justify-between gap-1">
                  <Blob name={artFor(item)} size={36} />
                  <button
                    type="button"
                    aria-label={`Mudar a situação de ${item.name}`}
                    className="relative z-1 -mt-2 -mr-2 flex min-h-11 items-center gap-0.5 pl-1"
                    onClick={() => setChanging(item.id)}
                  >
                    <ItemTag item={item} today={today} />
                    <ChevronDown aria-hidden size={14} className="text-muted" />
                  </button>
                </span>
                <Link
                  to={itemPath(item)}
                  className="font-bold after:absolute after:inset-0 after:rounded-[28px]"
                >
                  {item.name}
                </Link>
                <span className="text-muted text-sm">{itemSummary(item)}</span>
              </div>
            ))}
            {!list.length && <p className="text-muted col-span-full">Nada encontrado com esses filtros.</p>}
          </div>
        </>
      )}
      {item && (
        <Sheet title={item.name} onClose={() => setChanging(null)}>
          <Segmented
            label="Situação em casa"
            options={STATUS_OPTIONS}
            value={item.status}
            onChange={(next) => {
              actions.setStatus(item, next);
              setChanging(null);
            }}
          />
        </Sheet>
      )}
    </Screen>
  );
}
