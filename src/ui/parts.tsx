import type { ReactNode } from 'react';
import { expiryInfo, formatQuantity, type ExpiryInfo } from '../domain/items';
import { LOCATION_NAMES, STATUS_IDS, STATUS_NAMES, type Status } from '../domain/sectors';
import type { Item } from '../domain/types';
import { styles, tones, type Tone } from './styles';

export const STATUS_TONE: Record<Status, Tone> = { tem: 'sage', acabando: 'honey', falta: 'berry' };
export const LEVEL_TONE: Record<ExpiryInfo['level'], Tone> = {
  vencido: 'berry',
  urgente: 'berry',
  perto: 'honey',
  ok: 'sage',
};

export const itemPath = (item: Item) => `/item/${encodeURIComponent(item.id)}`;

export const itemSummary = (item: Item) =>
  [formatQuantity(item.quantity, item.unit), LOCATION_NAMES[item.location]].filter(Boolean).join(' · ');

export function Tag({ tone, children }: { tone: Tone; children: ReactNode }) {
  return (
    <span className={`rounded-xl px-2.5 py-1 text-[11px] font-extrabold whitespace-nowrap ${tones[tone]}`}>
      {children}
    </span>
  );
}

/** Validade quando há alerta (ou já venceu); senão a situação. */
export function ItemTag({ item, today }: { item: Item; today: string }) {
  const expiry = expiryInfo(item, today);
  if (expiry && expiry.level !== 'ok') return <Tag tone={LEVEL_TONE[expiry.level]}>{expiry.short}</Tag>;
  return <Tag tone={STATUS_TONE[item.status]}>{STATUS_NAMES[item.status]}</Tag>;
}

export function Chip({
  pressed,
  onClick,
  children,
}: {
  pressed?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className="border-line aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-bg min-h-11 shrink-0 rounded-full border px-4 text-[13px] font-bold"
    >
      {children}
    </button>
  );
}

export function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly { id: T; name: string; tone?: Tone }[];
  value: T;
  onChange: (id: T) => void;
}) {
  const selected: Record<Tone | 'ink', string> = {
    ink: 'aria-pressed:bg-ink aria-pressed:text-bg',
    sage: 'aria-pressed:bg-sage aria-pressed:text-sage-ink',
    honey: 'aria-pressed:bg-honey aria-pressed:text-honey-ink',
    berry: 'aria-pressed:bg-berry aria-pressed:text-berry-ink',
  };
  return (
    <div
      role="group"
      aria-label={label}
      className="bg-surface shadow-soft grid auto-cols-fr grid-flow-col gap-1 rounded-full p-1"
    >
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          aria-pressed={value === o.id}
          onClick={() => onChange(o.id)}
          className={`min-h-11 rounded-full text-[13px] font-bold ${selected[o.tone ?? 'ink']}`}
        >
          {o.name}
        </button>
      ))}
    </div>
  );
}

export const STATUS_OPTIONS = STATUS_IDS.map((id) => ({ id, name: STATUS_NAMES[id], tone: STATUS_TONE[id] }));

export function Field({ label, htmlFor, children }: { label: string; htmlFor: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <label htmlFor={htmlFor} className={styles.label}>
        {label}
      </label>
      {children}
    </div>
  );
}

export function EmptyState({ title, text, children }: { title: string; text: string; children?: ReactNode }) {
  return (
    <div className={`${styles.card} flex flex-col gap-2.5`}>
      <h2>{title}</h2>
      <p className="text-muted">{text}</p>
      {children}
    </div>
  );
}
