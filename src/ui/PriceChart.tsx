// Linha do preço ao longo do tempo (uma série). Os mesmos valores aparecem na lista de registros.
import { useState } from 'react';
import { daysBetween, shortDate } from '../domain/dates';
import { formatMoney, priceText } from '../domain/money';
import type { Price } from '../domain/types';

const W = 318;
const H = 160;
const LEFT = 44;
const RIGHT = 306;
const TOP = 24;
const BOTTOM = 128;

/** Um ponto por dia (vale o último registro), do mais antigo para o mais novo. */
export const perDay = (prices: Price[]) => [...new Map(prices.map((p) => [p.happenedOn, p])).values()];

export function PriceChart({ prices, label }: { prices: Price[]; label: string }) {
  const points = perDay(prices);
  const [active, setActive] = useState<string | null>(null);
  if (points.length < 2)
    return <p className="text-muted text-sm">Com um registro em outro dia, o gráfico aparece aqui.</p>;

  const values = points.map((p) => p.cents);
  const margin = Math.max((Math.max(...values) - Math.min(...values)) * 0.15, Math.max(...values) * 0.02, 1);
  const low = Math.min(...values) - margin;
  const high = Math.max(...values) + margin;
  const first = points[0]!.happenedOn;
  const span = daysBetween(first, points.at(-1)!.happenedOn);
  const x = (day: string) => LEFT + 6 + ((RIGHT - LEFT - 12) * daysBetween(first, day)) / span;
  const y = (cents: number) => BOTTOM - ((BOTTOM - TOP) * (cents - low)) / (high - low);
  const shown = points.find((p) => p.id === active) ?? null;
  const ends = [points[0]!, points.at(-1)!];

  return (
    <figure className="flex flex-col gap-1">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="h-auto w-full"
        role="group"
        aria-label={`Gráfico de preço: ${label}`}
      >
        {[high - margin, (high + low) / 2, low + margin].map((value) => (
          <g key={value}>
            <path d={`M${LEFT} ${y(value)}H${RIGHT}`} className="stroke-line" strokeWidth="1" />
            <text x="0" y={y(value) + 4} className="fill-muted text-sm font-semibold">
              {priceText(Math.round(value))}
            </text>
          </g>
        ))}
        <text x={LEFT} y={H - 8} className="fill-muted text-sm font-semibold">
          {shortDate(first)}
        </text>
        <text x={RIGHT} y={H - 8} textAnchor="end" className="fill-muted text-sm font-semibold">
          {shortDate(points.at(-1)!.happenedOn)}
        </text>
        <polyline
          points={points.map((p) => `${x(p.happenedOn)},${y(p.cents)}`).join(' ')}
          fill="none"
          pathLength={1}
          className="draw stroke-accent"
          strokeWidth="2"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
        {points.map((p) => (
          <g
            key={p.id}
            tabIndex={0}
            role="img"
            aria-label={`${shortDate(p.happenedOn)}: ${formatMoney(p.cents)}`}
            onPointerEnter={() => setActive(p.id)}
            onPointerDown={() => setActive(p.id)}
            onFocus={() => setActive(p.id)}
          >
            {/* Área de toque maior que o ponto. */}
            <circle cx={x(p.happenedOn)} cy={y(p.cents)} r="14" fill="transparent" />
            <circle
              cx={x(p.happenedOn)}
              cy={y(p.cents)}
              r={p.id === active ? 6 : 4.5}
              className="fill-accent stroke-surface"
              strokeWidth="2"
            />
          </g>
        ))}
        {/* Cada rótulo fica do lado em que a linha não passa. */}
        {ends.map((p, i) => (
          <text
            key={p.id}
            x={x(p.happenedOn)}
            y={y(p.cents) + (points[i ? points.length - 2 : 1]!.cents > p.cents ? 19 : -11)}
            textAnchor={i ? 'end' : 'start'}
            className="fill-ink pointer-events-none text-sm font-extrabold"
          >
            {priceText(p.cents)}
          </text>
        ))}
      </svg>
      <figcaption aria-live="polite" className="text-muted min-h-5 text-center text-sm">
        {shown ? `${shortDate(shown.happenedOn)}: ${formatMoney(shown.cents)}` : 'Toque em um ponto'}
      </figcaption>
    </figure>
  );
}
