import { shortDate } from '../domain/dates';
import { formatMoney, formatPercent } from '../domain/money';
import type { UnitPrice } from '../domain/prices';
import type { Price } from '../domain/types';

/** "R$ 4,29" ou "R$ 5,49/kg" */
export const priceLabel = (price: Pick<Price, 'cents' | 'per'>) =>
  `${formatMoney(price.cents)}${price.per === 'kg' ? '/kg' : ''}`;

export const unitLabel = (unit: UnitPrice) => `${formatMoney(unit.cents)}/${unit.base}`;

export const quantityLabel = (price: Pick<Price, 'quantity' | 'per'>) =>
  `${price.quantity.toLocaleString('pt-BR', { maximumFractionDigits: 3 })} ${price.per}`;

export const when = (price: Price, nameOf: (id: string) => string) =>
  `${nameOf(price.marketId)}, ${shortDate(price.happenedOn)}`;

/** ▲ subiu (ruim para o bolso), ▼ caiu. */
export function Change({ percent }: { percent: number | null }) {
  if (percent === null) return null;
  if (percent === 0) return <span className="text-muted font-extrabold">igual</span>;
  const up = percent > 0;
  return (
    <span className={`font-extrabold whitespace-nowrap ${up ? 'text-berry-ink' : 'text-accent'}`}>
      <span aria-hidden>{up ? '▲' : '▼'}</span>
      <span className="sr-only">{up ? 'subiu' : 'caiu'}</span> {formatPercent(percent)}
    </span>
  );
}
