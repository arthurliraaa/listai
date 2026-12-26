import { useState } from 'react';
import { daysBetween, isoDate, shortDate } from '../../domain/dates';
import { formatMoney } from '../../domain/money';
import { concludePlan, releasePlan, type PlanReport } from '../../domain/plans';
import { purchases } from '../../domain/prices';
import { useSession } from '../../ui/session';
import { Sheet } from '../../ui/Sheet';
import { styles } from '../../ui/styles';
import { plural } from '../../ui/syncText';
import { useActions } from '../../ui/useActions';
import { Comparison } from './Comparison';

export function ConcludeSheet({ report, onClose }: { report: PlanReport; onClose: () => void }) {
  const session = useSession();
  const actions = useActions();
  const today = isoDate();
  const recent = purchases(session.store.all('prices')).slice(0, 5);
  const [chosen, setChosen] = useState(
    recent[0] && daysBetween(recent[0].happenedOn, today) <= 7 ? recent[0].id : '',
  );
  const purchase = recent.find((p) => p.id === chosen);
  const missing = report.buying.map((l) => l.name);

  function conclude() {
    const ok = actions.apply(
      {
        plans: [concludePlan(report, purchase?.id ?? null, { today })],
        items: releasePlan(report.plan, session.store.all('items')),
      },
      `Feira "${report.plan.name}" concluída.`,
    );
    if (ok) onClose();
  }

  return (
    <Sheet title="Concluir feira" onClose={onClose}>
      {missing.length > 0 && (
        <p className="bg-honey text-honey-ink rounded-3xl px-4 py-3 text-sm font-bold">
          Ainda falta: {missing.join(', ')}.
        </p>
      )}
      <label className="flex flex-col gap-1.5">
        <span className={styles.label}>Qual foi a compra desta feira?</span>
        <select className={styles.input} value={chosen} onChange={(e) => setChosen(e.target.value)}>
          <option value="">Sem compra registrada</option>
          {recent.map((p) => (
            <option key={p.id} value={p.id}>
              {shortDate(p.happenedOn)} · {formatMoney(p.total)} · {plural(p.count, 'item', 'itens')}
            </option>
          ))}
        </select>
      </label>
      <Comparison forecast={report.plan.forecastCents ?? report.cents} total={purchase?.total ?? null} />
      <p className="text-muted text-[13px]">
        A feira sai da conta do estoque e as outras são recalculadas. O total da compra é o dela inteira,
        mesmo com itens de fora da feira.
      </p>
      <button type="button" className={styles.primary} onClick={conclude}>
        {missing.length ? 'Concluir mesmo assim' : 'Concluir feira'}
      </button>
    </Sheet>
  );
}
