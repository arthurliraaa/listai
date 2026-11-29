import { ChevronDown } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { newId } from '../data/id';
import { MARKET_KIND_NAMES, MARKET_NAME_MAX, createMarket, findMarket } from '../domain/market';
import { MARKET_KINDS, type Market, type MarketKind } from '../domain/types';
import { selectMarket } from './market';
import { Segmented } from './parts';
import { useSession } from './session';
import { styles } from './styles';
import { useActions } from './useActions';

const KIND_OPTIONS = MARKET_KINDS.map((id) => ({ id, name: MARKET_KIND_NAMES[id] }));

export function NewMarketForm({ title = 'Novo mercado', onDone }: { title?: string; onDone?: () => void }) {
  const session = useSession();
  const { record } = useActions();
  const [name, setName] = useState('');
  const [kind, setKind] = useState<MarketKind>('loja');
  const [error, setError] = useState('');

  function save(event: FormEvent) {
    event.preventDefault();
    setError('');
    try {
      // Um nome já usado apenas seleciona o mercado que existe.
      const existing = findMarket(session.store.all('markets'), name);
      const market = existing ?? createMarket({ name, kind }, { id: newId() });
      if (!existing && !record({ markets: [market] })) return;
      selectMarket(market.id);
      setName('');
      onDone?.();
    } catch (e) {
      setError((e as Error).message);
    }
  }

  return (
    <form noValidate className={`${styles.card} flex flex-col gap-3`} onSubmit={save}>
      <h2>{title}</h2>
      <input
        className="bg-bg min-h-12.5 w-full rounded-full px-4.5 text-base"
        maxLength={MARKET_NAME_MAX}
        autoComplete="off"
        aria-label="Nome do mercado"
        placeholder="Nome do mercado ou da loja online"
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
      <Segmented label="Tipo de mercado" options={KIND_OPTIONS} value={kind} onChange={setKind} />
      {error && (
        <p role="alert" className="text-berry-ink text-sm font-bold">
          {error}
        </p>
      )}
      <button type="submit" className={styles.primary}>
        Salvar mercado
      </button>
    </form>
  );
}

/** Botão compacto do cabeçalho para trocar de mercado. */
export function MarketSelect({
  markets,
  current,
  onNew,
}: {
  markets: Market[];
  current: Market;
  onNew: () => void;
}) {
  return (
    <span className="bg-surface shadow-soft relative flex h-11.5 min-w-0 items-center rounded-full">
      <select
        aria-label="Mercado atual"
        className="h-full max-w-44 min-w-0 appearance-none truncate rounded-full bg-transparent pr-9 pl-4 text-sm font-bold"
        value={current.id}
        onChange={(e) => (e.target.value === 'novo' ? onNew() : selectMarket(e.target.value))}
      >
        {markets.map((m) => (
          <option key={m.id} value={m.id}>
            {m.name}
          </option>
        ))}
        <option value="novo">+ Novo mercado</option>
      </select>
      <ChevronDown aria-hidden size={16} className="pointer-events-none absolute right-3" />
    </span>
  );
}

/** Escolha de mercado em botões, usada ao anotar um preço. */
export function MarketChoice({ markets, current }: { markets: Market[]; current: Market }) {
  const [adding, setAdding] = useState(false);
  return (
    <>
      <fieldset className="grid grid-cols-2 gap-2">
        <legend className="font-display mb-2 text-lg">Em qual mercado?</legend>
        {markets.map((m) => (
          <label
            key={m.id}
            className="bg-surface has-checked:border-accent flex min-h-12 min-w-0 items-center gap-2.5 rounded-3xl border-2 border-transparent px-4 text-[13px] font-bold"
          >
            <input
              type="radio"
              name="mercado"
              className="size-4.5 shrink-0 accent-[#5e7f58]"
              checked={m.id === current.id}
              onChange={() => selectMarket(m.id)}
            />
            <span className="min-w-0 wrap-anywhere">{m.name}</span>
          </label>
        ))}
        <button
          type="button"
          aria-expanded={adding}
          className="border-muted text-accent min-h-12 rounded-3xl border border-dashed text-[13px] font-extrabold"
          onClick={() => setAdding((v) => !v)}
        >
          Novo mercado
        </button>
      </fieldset>
      {adding && <NewMarketForm onDone={() => setAdding(false)} />}
    </>
  );
}
