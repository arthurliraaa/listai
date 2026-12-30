// "Onde comprar esta lista": quanto ela custa em cada mercado, pelos preços já registrados.
import { isOnList } from './items';
import { byId, estimate, latestFirst, pricesFor, productOf, unitPrice } from './prices';
import type { Item, Market, Price, Product } from './types';

export interface MarketTotal {
  market: Market;
  /** Total da lista. Item sem preço aqui entra com o preço de outro mercado, para os totais serem comparáveis. */
  cents: number;
  /** Itens com preço neste mercado. */
  known: number;
  /** Itens que usaram o preço de outro mercado. */
  borrowed: number;
  /** Data do preço mais antigo usado deste mercado. */
  oldest: string;
  best: boolean;
}

export function compareMarkets(items: Item[], prices: Price[], products: Product[], markets: Market[]) {
  const map = byId(products);
  const totals = new Map(
    markets.map((market) => [market.id, { market, cents: 0, known: 0, borrowed: 0, oldest: '9999' }]),
  );
  let priced = 0;
  let unknown = 0;

  for (const item of items.filter(isOnList)) {
    const own = pricesFor(prices, item, items);
    // O que já está no carrinho não vai mais mudar de mercado.
    if (item.checked || own.some((p) => p.kind === 'cart')) continue;
    const base = estimate(own, { brand: item.brand, products: map });
    if (!base) {
      unknown++;
      continue;
    }
    priced++;
    const baseUnit = unitPrice(base.price, productOf(base.price, map));
    for (const row of totals.values()) {
      const local = own.filter((p) => p.marketId === row.market.id).sort(latestFirst);
      // A mesma quantidade em todos: só serve preço na mesma medida (quilo, litro ou unidade).
      const same = local.filter((p) => unitPrice(p, productOf(p, map)).base === baseUnit.base);
      const found = estimate(same, { brand: item.brand, productId: base.price.productId, products: map });
      if (!found) {
        row.cents += base.cents;
        row.borrowed++;
        continue;
      }
      const unit = unitPrice(found.price, productOf(found.price, map));
      row.cents += Math.round((base.cents * unit.cents) / baseUnit.cents);
      row.known++;
      if (found.price.happenedOn < row.oldest) row.oldest = found.price.happenedOn;
    }
  }

  const sorted = [...totals.values()]
    .filter((r) => r.known > 0)
    .sort((a, b) => a.cents - b.cents || b.known - a.known);
  const [first, second] = sorted;
  // Com menos da metade dos preços, a diferença diz pouco sobre o mercado.
  const winner = first && second && first.cents < second.cents && first.known * 2 >= priced ? first : null;
  const rows: MarketTotal[] = sorted.map((r) => ({ ...r, best: r === winner }));
  return { rows, unknown };
}
