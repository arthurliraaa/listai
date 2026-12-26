import { Link } from 'react-router';
import { newId } from '../../data/id';
import { listState, sendPlan, type PlanReport } from '../../domain/plans';
import { useSession } from '../../ui/session';
import { styles } from '../../ui/styles';
import { plural } from '../../ui/syncText';
import { useActions } from '../../ui/useActions';

/** Enviar o que falta para a lista do dia a dia, ou atualizá-la quando a feira muda. */
export function ListBox({ report }: { report: PlanReport }) {
  const session = useSession();
  const actions = useActions();
  const items = session.store.all('items');
  const state = listState(report, items);

  function send() {
    const sent = sendPlan(report, items, session.store.all('prices'), { newId });
    const count = report.buying.length;
    const kept = sent.stale.length ? ` Confira na lista: ${sent.stale.join(', ')}.` : '';
    actions.apply(
      { items: sent.items, plans: [sent.plan] },
      state === 'none'
        ? `${plural(count, 'item enviado', 'itens enviados')} para a lista.`
        : `Lista atualizada.${kept}`,
    );
  }

  if (state === 'outdated')
    return (
      <div className="bg-honey text-honey-ink flex flex-col gap-2 rounded-[28px] px-5 py-3">
        <strong>A feira mudou e a lista está desatualizada.</strong>
        <button type="button" className={styles.primary} onClick={send}>
          Atualizar a lista
        </button>
      </div>
    );
  if (state === 'current')
    return (
      <Link to="/lista" className={styles.primary}>
        Já está na lista. Ver a lista
      </Link>
    );
  if (!report.buying.length) return null;
  return (
    <button type="button" className={styles.primary} onClick={send}>
      Enviar para a lista
    </button>
  );
}
