// Registrar um preço: no carrinho ou só anotado. Usado pelo leitor, por itens sem código e ao anotar.
import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { newId } from '../data/id';
import type { FoundProduct } from '../data/lookup';
import { guess } from '../domain/catalog';
import { isValidDate, isoDate } from '../domain/dates';
import { NAME_MAX, BRAND_MAX, findByName, isOnList, parseQuantity } from '../domain/items';
import { findProduct, productDetail } from '../domain/market';
import { formatMoney, parsePrice, priceText } from '../domain/money';
import {
  byId,
  cartOf,
  compare,
  forecast,
  lineTotal,
  pricesFor,
  productOf,
  ranking,
  reference,
  unitPrice,
} from '../domain/prices';
import { priceVerdict, type Verdict } from '../domain/verdict';
import { addToCart, notePrice, type Entry } from '../domain/shopping';
import { SIZE_UNITS, type Market, type PriceUnit, type Product } from '../domain/types';
import { useMarkets } from './market';
import { Field, Segmented } from './parts';
import { Change, priceLabel, unitLabel, when } from './priceParts';
import { useSession } from './session';
import { styles, tones } from './styles';
import { TagPhoto } from './TagPhoto';
import { useActions } from './useActions';

export interface Subject {
  /** Nome do tipo (item). Vazio quando um código novo ainda precisa de nome. */
  itemName: string;
  barcode?: string | null;
  /** Produto já cadastrado. */
  product?: Product | null;
  /** Dados vindos da busca pelo código. */
  found?: FoundProduct | null;
}

const PER_OPTIONS = [
  { id: 'un', name: 'Por unidade' },
  { id: 'kg', name: 'Por kg' },
] as const;

const box = 'bg-surface shadow-soft flex min-w-0 flex-col rounded-[22px] px-4.5 py-2';
const bigInput = 'font-display w-full min-w-0 bg-transparent text-3xl';
const summary = 'text-accent min-h-11 cursor-pointer content-center px-1.5 text-sm font-extrabold';

const VERDICT_TEXT: Record<Verdict['kind'], (v: Verdict) => string> = {
  lowest: () => 'Menor preço dos últimos 6 meses',
  above: (v) => `${'percent' in v ? v.percent : 0}% acima do normal`,
  below: (v) => `${'percent' in v ? v.percent : 0}% abaixo do normal`,
};

export function PriceForm({
  subject,
  market,
  mode,
  onDone,
}: {
  subject: Subject;
  market: Market;
  /** buy: pode ir para o carrinho; note: só anota, com data. */
  mode: 'buy' | 'note';
  onDone: () => void;
}) {
  const session = useSession();
  const { apply } = useActions();
  const { nameOf } = useMarkets();
  const items = session.store.all('items');
  const products = session.store.all('products');
  const prices = session.store.all('prices');
  const map = byId(products);

  const known = subject.product ?? null;
  const [typeName, setTypeName] = useState(subject.itemName);
  const [brand, setBrand] = useState(subject.found?.brand ?? '');
  const [size, setSize] = useState(
    subject.found?.size?.toLocaleString('pt-BR', { useGrouping: false }) ?? '',
  );
  const [sizeUnit, setSizeUnit] = useState<string>(subject.found?.sizeUnit ?? 'g');
  const [price, setPrice] = useState('');
  const [date, setDate] = useState(() => isoDate());
  const [expiresOn, setExpiresOn] = useState('');
  const [error, setError] = useState('');

  const item = findByName(items, typeName);
  const own = typeName.trim() ? pricesFor(prices, { id: item?.id ?? null, name: typeName }, items) : [];

  const details = { barcode: subject.barcode, brand, size, sizeUnit };
  let product = known;
  if (!product && (subject.barcode || brand.trim() || size.trim())) {
    try {
      product = findProduct(products, { ...details, itemName: typeName });
    } catch {
      // Tamanho ainda sendo digitado.
    }
  }
  const previous = reference(own, {
    marketId: market.id,
    productId: product?.id,
    brand: item?.brand,
    products: map,
  });

  const sector = guess(typeName)?.sector;
  const weighed = !subject.barcode && (sector === 'hortifruti' || sector === 'acougue');
  const [chosenPer, setPer] = useState<PriceUnit | null>(null);
  const per = chosenPer ?? previous?.per ?? (weighed ? 'kg' : 'un');
  const [chosenQuantity, setQuantity] = useState<string | null>(null);
  const quantity = chosenQuantity ?? '1';

  const cents = parsePrice(price);
  let amount: number | null = null;
  try {
    amount = parseQuantity(quantity);
  } catch {
    // Quantidade ainda sendo digitada.
  }

  // O produto como ficaria, para calcular o preço por quilo antes de salvar.
  const sizeNumber = Number(size.replace(',', '.'));
  const draft = known ?? (sizeNumber > 0 ? ({ size: sizeNumber, sizeUnit } as Product) : product);
  const unit = cents ? unitPrice({ cents, per }, draft) : null;
  const change = unit && previous ? compare(unit, unitPrice(previous, productOf(previous, map))) : null;
  const verdict = unit && priceVerdict(own, products, unit, product?.id ?? null, isoDate());
  const cheaper =
    unit &&
    ranking(own, products).find(
      (row) =>
        row.unit.base === unit.base &&
        row.unit.cents < unit.cents &&
        (row.price.productId !== (product?.id ?? null) || row.price.marketId !== market.id),
    );
  const already = cartOf(own);

  const entry = (value: number): Entry => ({
    itemName: typeName,
    productId: known?.id,
    product: known ? undefined : { ...details, name: subject.found?.name, sector },
    marketId: market.id,
    cents: value,
    per,
    quantity,
    expiresOn: expiresOn || null,
    happenedOn: mode === 'note' ? date : isoDate(),
  });

  // Como a previsão fica se este preço for para o carrinho.
  let after: number | null = null;
  if (mode === 'buy' && cents && amount && typeName.trim()) {
    try {
      let count = 0;
      const changes = addToCart(entry(cents), { items, products }, { newId: () => `previa-${count++}` });
      const merged = byId(items);
      for (const changed of changes.items ?? []) merged.set(changed.id, changed);
      after = forecast(
        [...merged.values()],
        [...prices, ...(changes.prices ?? [])],
        [...products, ...(changes.products ?? [])],
        market.id,
      ).total;
    } catch {
      after = null;
    }
  }

  function save(kind: 'cart' | 'seen') {
    setError('');
    try {
      if (!typeName.trim()) throw new Error('Informe o tipo do item.');
      if (!cents) throw new Error('Informe o preço, por exemplo 4,29.');
      if (!amount) throw new Error(per === 'kg' ? 'Informe o peso.' : 'Informe a quantidade.');
      if (!isValidDate(date)) throw new Error('Data inválida.');
      const make = kind === 'cart' ? addToCart : notePrice;
      const changes = make(entry(cents), { items, products }, { newId });
      const name = changes.prices?.[0]?.itemName ?? typeName;
      const message =
        kind === 'cart' ? `${name} no carrinho.` : `Preço de ${name} anotado em ${market.name}.`;
      if (!apply(changes, message)) return;
      session.track('anotou_preco');
      onDone();
    } catch (e) {
      setError((e as Error).message);
    }
  }

  return (
    <form
      noValidate
      className="flex flex-col gap-3"
      onSubmit={(e: FormEvent) => {
        e.preventDefault();
        save(mode === 'buy' ? 'cart' : 'seen');
      }}
    >
      {!subject.itemName || subject.found ? (
        <Field label="Tipo (como aparece na lista)" htmlFor="tipo">
          <input
            id="tipo"
            list="tipos"
            className={styles.input}
            maxLength={NAME_MAX}
            autoComplete="off"
            placeholder="Ex.: Molho de tomate"
            value={typeName}
            onChange={(e) => setTypeName(e.target.value)}
          />
          <datalist id="tipos">
            {items
              .filter((i) => !i.deletedAt)
              .map((i) => (
                <option key={i.id} value={i.name} />
              ))}
          </datalist>
        </Field>
      ) : null}
      {item && isOnList(item) && (
        <p className="text-sage-ink bg-sage rounded-full px-4 py-1.5 text-center text-sm font-bold">
          {item.name} está na lista.
        </p>
      )}

      {!known && (
        <details open={Boolean(subject.barcode && !subject.found)}>
          <summary className={summary}>
            Marca e tamanho (opcional)
            {brand || size ? `: ${[brand, size && `${size} ${sizeUnit}`].filter(Boolean).join(' · ')}` : ''}
          </summary>
          <div className="grid grid-cols-[2fr_1fr_auto] gap-2 pt-1">
            <input
              className={styles.input}
              aria-label="Marca"
              placeholder="Marca"
              maxLength={BRAND_MAX}
              value={brand}
              onChange={(e) => setBrand(e.target.value)}
            />
            <input
              className={styles.input}
              aria-label="Tamanho da embalagem"
              placeholder="Tam."
              inputMode="decimal"
              value={size}
              onChange={(e) => setSize(e.target.value)}
            />
            <select
              aria-label="Medida do tamanho"
              className={`${styles.input} w-auto! px-3!`}
              value={sizeUnit}
              onChange={(e) => setSizeUnit(e.target.value)}
            >
              {SIZE_UNITS.map((u) => (
                <option key={u}>{u}</option>
              ))}
            </select>
          </div>
        </details>
      )}

      <Segmented label="Preço por" options={PER_OPTIONS} value={per} onChange={setPer} />
      <div className="grid grid-cols-[3fr_2fr] gap-2.5">
        <div className={box}>
          <label htmlFor="preco" className="text-muted text-sm font-bold">
            {per === 'kg' ? 'Preço por kg (R$)' : 'Preço de cada (R$)'}
          </label>
          <input
            id="preco"
            className={bigInput}
            inputMode="decimal"
            autoComplete="off"
            placeholder="0,00"
            value={price}
            onChange={(e) => {
              setError('');
              setPrice(e.target.value);
            }}
          />
        </div>
        <div className={box}>
          <label htmlFor="quantidade" className="text-muted text-sm font-bold">
            {per === 'kg' ? 'Peso (kg)' : 'Quantidade'}
          </label>
          <input
            id="quantidade"
            className={bigInput}
            inputMode="decimal"
            autoComplete="off"
            value={quantity}
            onFocus={(e) => e.target.select()}
            onChange={(e) => {
              setError('');
              setQuantity(e.target.value);
            }}
          />
        </div>
      </div>

      <TagPhoto
        onPick={(found) => {
          setError('');
          setPrice(priceText(found.cents));
          setPer(found.per === 'kg' ? 'kg' : null);
        }}
      />

      {cents !== null && amount !== null && amount > 0 && (
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 px-1.5">
          <span className="text-sm font-bold">
            {unit && unit.base !== 'un' && per === 'un' ? unitLabel(unit) : ''}
          </span>
          <strong className="font-display text-xl">
            Total {formatMoney(lineTotal({ cents, quantity: amount }))}
          </strong>
        </div>
      )}
      {verdict && (
        <p
          data-testid="verdict"
          className={`rounded-full px-4 py-2 text-center text-sm font-extrabold ${tones[verdict.kind === 'above' ? 'berry' : 'sage']}`}
        >
          {VERDICT_TEXT[verdict.kind](verdict)}
        </p>
      )}
      {after !== null && (
        <p className="text-center text-sm font-bold">
          Com este item, a previsão passa a {formatMoney(after)}
        </p>
      )}

      {previous && (
        <div className="flex flex-wrap items-center justify-between gap-2.5" data-testid="previous-price">
          <div className="flex flex-col">
            <span className="text-sm font-extrabold">
              Última: {priceLabel(previous)} <Change percent={change} />
            </span>
            <span className="text-muted text-sm">
              {[productDetail(productOf(previous, map)), when(previous, nameOf)].filter(Boolean).join(' · ')}
            </span>
          </div>
          <button
            type="button"
            className="border-accent text-accent min-h-11 rounded-full border px-4 text-sm font-extrabold"
            onClick={() => {
              setPrice(priceText(previous.cents));
              setPer(previous.per);
            }}
          >
            Usar {formatMoney(previous.cents)}
          </button>
        </div>
      )}
      {cheaper && (
        <Link
          to={`/precos?tipo=${encodeURIComponent(typeName.trim())}`}
          className="bg-sage text-sage-ink flex min-h-13 flex-col justify-center rounded-3xl px-5 py-2"
        >
          <span className="text-sm font-extrabold">
            Mais em conta: {productDetail(productOf(cheaper.price, map)) || cheaper.price.itemName},{' '}
            {unitLabel(cheaper.unit)}
          </span>
          <span className="text-sm">{when(cheaper.price, nameOf)}</span>
        </Link>
      )}
      {already.length > 0 && (
        <p className="text-muted text-center text-sm">
          Já no carrinho:{' '}
          {already.map((p) => `${p.quantity.toLocaleString('pt-BR')} × ${priceLabel(p)}`).join(', ')}
        </p>
      )}

      {mode === 'buy' ? (
        <details>
          <summary className={summary}>Validade (opcional)</summary>
          <input
            type="date"
            aria-label="Validade (opcional)"
            className={`${styles.input} mt-1`}
            value={expiresOn}
            onChange={(e) => setExpiresOn(e.target.value)}
          />
        </details>
      ) : (
        <Field label="Data" htmlFor="data">
          <input
            id="data"
            type="date"
            className={styles.input}
            max={isoDate()}
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </Field>
      )}

      {error && (
        <p role="alert" className="text-berry-ink text-sm font-bold">
          {error}
        </p>
      )}
      <button type="submit" className={styles.primary}>
        {mode === 'buy' ? `Adicionar ao carrinho · ${market.name}` : `Salvar preço em ${market.name}`}
      </button>
      {mode === 'buy' && (
        <button type="button" className={styles.text} onClick={() => save('seen')}>
          Só anotar o preço
        </button>
      )}
    </form>
  );
}
