import { X } from 'lucide-react';
import { Link } from 'react-router';
import { artFor, guess } from '../../domain/catalog';
import { isoDate, shortDate } from '../../domain/dates';
import { isOnList } from '../../domain/items';
import { formatMoney } from '../../domain/money';
import {
  byId,
  cartOf,
  compare,
  lineTotal,
  pricesFor,
  productOf,
  reference,
  unitPrice,
} from '../../domain/prices';
import { removeFromCart } from '../../domain/shopping';
import { FinishButton } from '../../ui/FinishButton';
import { Art } from '../../ui/Art';
import { ForecastCard } from '../../ui/ForecastCard';
import { BackLink, Heading, Screen } from '../../ui/layout';
import { useMarkets } from '../../ui/market';
import { EmptyState } from '../../ui/parts';
import { Change, priceLabel, quantityLabel } from '../../ui/priceParts';
import { useSession } from '../../ui/session';
import { styles } from '../../ui/styles';
import { useActions } from '../../ui/useActions';
import { useWakeLock } from '../../ui/useWakeLock';

export function Cart() {
  useWakeLock(true);
  const session = useSession();
  const actions = useActions();
  const { current, nameOf } = useMarkets();
  const items = session.store.all('items');
  const prices = session.store.all('prices');
  const products = byId(session.store.all('products'));
  const cart = cartOf(prices);
  const list = items.filter(isOnList);
  const priced = new Set(cart.map((p) => p.itemId));
  const unpriced = list.filter((i) => i.checked && !priced.has(i.id));
  const missing = list.filter((i) => !i.checked && !priced.has(i.id));

  return (
    <Screen
      title="Carrinho"
      header={
        <>
          <BackLink fixed to="/mercado" label="Voltar ao leitor" />
          <Heading
            title="Carrinho"
            subtitle={[current?.name, `hoje, ${shortDate(isoDate())}`].filter(Boolean).join(' · ')}
          />
        </>
      }
      footer={
        (cart.length > 0 || unpriced.length > 0) && (
          <div className="flex flex-col px-5.5 pt-1.5 pb-[calc(env(safe-area-inset-bottom,0px)+14px)] lg:pb-6">
            <FinishButton label="Finalizar compra e guardar em casa" />
          </div>
        )
      }
    >
      <ForecastCard />

      {cart.length > 0 && (
        <ul aria-label="No carrinho">
          {cart.map((price) => {
            const product = productOf(price, products);
            const item = items.find((i) => i.id === price.itemId);
            const name = item?.name ?? price.itemName;
            const own = pricesFor(prices, { id: price.itemId, name }, items);
            const before = reference(own, { productId: price.productId, marketId: price.marketId });
            const change = before
              ? compare(unitPrice(price, product), unitPrice(before, productOf(before, products)))
              : null;
            return (
              <li
                key={price.id}
                data-testid="cart-row"
                className="border-line flex min-h-16 items-center gap-3 border-b py-1.5 last:border-b-0"
              >
                <Art
                  name={artFor({ name, sector: item?.sector ?? guess(name)?.sector ?? 'mercearia' })}
                  size={38}
                />
                <span className="flex min-w-0 flex-1 flex-col wrap-anywhere">
                  <strong>{name}</strong>
                  <span className="text-muted text-sm">
                    {[
                      product?.brand,
                      `${quantityLabel(price)} × ${priceLabel(price)}`,
                      nameOf(price.marketId),
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </span>
                  {before && (
                    <span className="text-muted text-sm">
                      antes {priceLabel(before)} · {nameOf(before.marketId)}
                    </span>
                  )}
                </span>
                <span className="flex flex-col items-end text-sm">
                  <strong>{formatMoney(lineTotal(price))}</strong>
                  <Change percent={change} />
                </span>
                <button
                  type="button"
                  aria-label={`Tirar ${name} do carrinho`}
                  className="text-muted -mr-2 flex size-11 shrink-0 items-center justify-center"
                  onClick={() =>
                    actions.apply(removeFromCart(price, items, prices), `${name} saiu do carrinho.`)
                  }
                >
                  <X aria-hidden size={18} />
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {unpriced.length > 0 && (
        <section>
          <h2 className="text-muted text-base! font-semibold">Pegos sem preço</h2>
          <ul>
            {unpriced.map((item) => (
              <li key={item.id}>
                <Link
                  to={`/mercado/sem-codigo?item=${encodeURIComponent(item.name)}`}
                  className="border-line flex min-h-13 items-center justify-between gap-2.5 border-b"
                >
                  <strong className="min-w-0 wrap-anywhere">{item.name}</strong>
                  <span className="text-accent shrink-0 text-sm font-extrabold">Informar preço</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {missing.length > 0 && (
        <Link to="/lista" className={styles.text}>
          Ainda na lista: {missing.map((i) => i.name).join(', ')}
        </Link>
      )}

      {!cart.length && !unpriced.length && (
        <EmptyState
          title="Carrinho vazio"
          text="Leia um código, registre um item sem código ou marque os itens na lista."
        >
          <Link to="/mercado" className={styles.primary}>
            Ir ao leitor
          </Link>
        </EmptyState>
      )}
    </Screen>
  );
}
