import { formatMoney } from '../../domain/money';
import { styles } from '../../ui/styles';

/** O que o app previu e o que a compra custou. */
export function Comparison({ forecast, total }: { forecast: number | null; total: number | null }) {
  return (
    <dl className={`${styles.card} grid grid-cols-2 gap-2`}>
      {(
        [
          ['Previsão', forecast],
          ['Compra', total],
        ] as const
      ).map(([label, cents]) => (
        <div key={label} className="flex flex-col">
          <dt className={styles.label}>{label}</dt>
          <dd className="font-display px-1.5 text-2xl">{cents ? formatMoney(cents) : '—'}</dd>
        </div>
      ))}
    </dl>
  );
}
