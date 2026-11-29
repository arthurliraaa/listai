import { useState } from 'react';
import { artFor, guess, normalize } from '../domain/catalog';
import { NAME_MAX, findByName, isOnList } from '../domain/items';
import { pricedTypes, pricesFor, reference } from '../domain/prices';
import { SECTOR_IDS, SECTOR_NAMES, type SectorId } from '../domain/sectors';
import { Art } from './Art';
import { useMarkets } from './market';
import { Chip } from './parts';
import { priceLabel, when } from './priceParts';
import { useSession } from './session';
import { styles } from './styles';

interface Option {
  name: string;
  sector: SectorId;
  onList: boolean;
  count: number;
}

const LIMIT = 40;

/** Escolher o tipo sem digitar tudo: primeiro o que está na lista, depois o mais comprado. */
export function TypePicker({ onPick }: { onPick: (name: string) => void }) {
  const session = useSession();
  const { current, nameOf } = useMarkets();
  const [query, setQuery] = useState('');
  const [sector, setSector] = useState<SectorId | null>(null);
  const items = session.store.all('items');
  const prices = session.store.all('prices');
  const products = session.store.all('products');

  const types = pricedTypes(prices, items);
  const options = new Map<string, Option>();
  for (const item of items.filter((i) => !i.deletedAt))
    options.set(normalize(item.name), {
      name: item.name,
      sector: item.sector,
      onList: isOnList(item),
      count: 0,
    });
  for (const { target, count } of types) {
    const key = normalize(target.name);
    const found = options.get(key);
    if (found) found.count = count;
    else
      options.set(key, {
        name: target.name,
        sector:
          products.find((p) => normalize(p.itemName) === key)?.sector ??
          guess(target.name)?.sector ??
          'mercearia',
        onList: false,
        count,
      });
  }

  const wanted = normalize(query);
  const all = [...options.values()];
  const shown = all
    .filter((o) => (!sector || o.sector === sector) && normalize(o.name).includes(wanted))
    .sort(
      (a, b) =>
        Number(b.onList) - Number(a.onList) || b.count - a.count || a.name.localeCompare(b.name, 'pt-BR'),
    )
    .slice(0, LIMIT);
  const sectors = SECTOR_IDS.filter((id) => all.some((o) => o.sector === id));
  const isNew = query.trim() && !all.some((o) => normalize(o.name) === wanted);

  return (
    <>
      <input
        className={styles.input}
        type="search"
        autoComplete="off"
        maxLength={NAME_MAX}
        aria-label="Buscar ou digitar o item"
        placeholder="Buscar ou digitar o item"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      {sectors.length > 1 && (
        <div className="-mx-5.5 flex gap-2 overflow-x-auto px-5.5 py-1" role="group" aria-label="Setores">
          <Chip pressed={!sector} onClick={() => setSector(null)}>
            Todos
          </Chip>
          {sectors.map((id) => (
            <Chip key={id} pressed={sector === id} onClick={() => setSector(sector === id ? null : id)}>
              {SECTOR_NAMES[id]}
            </Chip>
          ))}
        </div>
      )}
      {isNew && (
        <button type="button" className={styles.primary} onClick={() => onPick(query.trim())}>
          Registrar "{query.trim()}"
        </button>
      )}
      {!all.length && !query && (
        <p className="text-muted text-center">Digite o nome do item, por exemplo "Banana".</p>
      )}
      <ul className="flex flex-col gap-2">
        {shown.map((option) => {
          const item = findByName(items, option.name);
          const last = reference(pricesFor(prices, { id: item?.id ?? null, name: option.name }, items), {
            marketId: current?.id,
          });
          return (
            <li key={normalize(option.name)}>
              <button
                type="button"
                data-testid="type-option"
                className="bg-surface shadow-soft flex min-h-15.5 w-full items-center gap-3.5 rounded-full px-4.5 py-2 text-left"
                onClick={() => onPick(option.name)}
              >
                <Art name={artFor(option)} size={42} />
                <span className="flex min-w-0 flex-col wrap-anywhere">
                  <strong>{option.name}</strong>
                  <span className="text-muted text-xs">
                    {[
                      option.onList ? 'na lista' : '',
                      last ? `${priceLabel(last)} · ${when(last, nameOf)}` : '',
                    ]
                      .filter(Boolean)
                      .join(' · ') || SECTOR_NAMES[option.sector]}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </>
  );
}
