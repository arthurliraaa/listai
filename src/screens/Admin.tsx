// Quais ferramentas são mais usadas. Só totais; a permissão é conferida no servidor.
import { useEffect, useState } from 'react';
import { EVENTS, type Metrics, type UsageEvent } from '../domain/usage';
import { BackLink, Heading, Screen } from '../ui/layout';
import { EmptyState, Segmented } from '../ui/parts';
import { useSession } from '../ui/session';
import { styles } from '../ui/styles';
import { plural } from '../ui/syncText';

const PERIODS = [
  { id: '7', name: '7 dias' },
  { id: '30', name: '30 dias' },
  { id: '90', name: '90 dias' },
] as const;
type Period = (typeof PERIODS)[number]['id'];

const people = (n: number) => plural(n, 'pessoa', 'pessoas');

function Bars({ title, kind, tools }: { title: string; kind: UsageEvent['kind']; tools: Metrics['tools'] }) {
  const rows = EVENTS.filter((e) => e.kind === kind)
    .map((e) => ({ ...e, times: 0, people: 0, ...tools.find((t) => t.event === e.id) }))
    .sort((a, b) => b.times - a.times || a.name.localeCompare(b.name, 'pt-BR'));
  const used = rows.filter((r) => r.times);
  const unused = rows.filter((r) => !r.times);
  const highest = used[0]?.times ?? 1;
  return (
    <section className={`${styles.card} flex flex-col gap-3`}>
      <h2>{title}</h2>
      <ol className="flex flex-col gap-3">
        {used.map((r) => (
          <li key={r.id} data-testid="tool" className="flex flex-col gap-1 text-sm">
            <span className="flex items-baseline justify-between gap-3">
              <strong>{r.name}</strong>
              <span className="text-muted shrink-0">
                {r.times}× · {people(r.people)}
              </span>
            </span>
            <span aria-hidden className="bg-line h-2.5 rounded-full">
              <span
                className="grow-x bg-accent block h-full rounded-full"
                style={{ width: `${Math.max((r.times / highest) * 100, 2)}%` }}
              />
            </span>
          </li>
        ))}
      </ol>
      {unused.length > 0 && (
        <p className="text-muted text-sm">
          <strong>Sem uso no período:</strong> {unused.map((r) => r.name).join(', ')}.
        </p>
      )}
    </section>
  );
}

function Steps({ metrics: { accounts, steps } }: { metrics: Metrics }) {
  const rows = [
    ['Criaram a conta', accounts],
    ['Têm uma casa', steps.house],
    ['Cadastraram um item', steps.item],
    ['Finalizaram uma compra', steps.purchase],
  ] as const;
  return (
    <section className={`${styles.card} flex flex-col gap-1`}>
      <h2>Até onde cada pessoa chegou</h2>
      <p className="text-muted text-sm">Desde o começo, não só no período.</p>
      <dl className="text-sm">
        {rows.map(([name, value]) => (
          <div
            key={name}
            className="border-line flex min-h-11 items-center justify-between gap-3 border-b last:border-b-0"
          >
            <dt>{name}</dt>
            <dd className="font-extrabold">
              {value}
              {accounts > 0 && (
                <span className="text-muted font-medium"> · {Math.round((value / accounts) * 100)}%</span>
              )}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export function Admin() {
  const session = useSession();
  const [period, setPeriod] = useState<Period>('30');
  const [answer, setAnswer] = useState<{ period: Period; metrics?: Metrics; error?: string } | null>(null);

  useEffect(() => {
    let open = true;
    const show = (next: { metrics?: Metrics; error?: string }) => open && setAnswer({ period, ...next });
    Promise.resolve()
      .then(() => session.adminMetrics(Number(period)))
      .then(
        (metrics) => show({ metrics }),
        (e: Error) => show({ error: e.message }),
      );
    return () => {
      open = false;
    };
  }, [session, period]);

  const current = answer?.period === period ? answer : null;
  const metrics = current?.metrics;

  return (
    <Screen
      title="Uso do Listaí"
      wide
      header={
        <>
          <BackLink to="/casa" label="Voltar à casa" />
          <Heading title="Uso do Listaí" subtitle="Só totais, sem dados das casas" />
        </>
      }
    >
      <Segmented label="Período" options={PERIODS} value={period} onChange={setPeriod} />
      {!current && (
        <p role="status" className="text-muted">
          Carregando…
        </p>
      )}
      {current?.error && <EmptyState title="Não foi possível abrir" text={current.error} />}
      {metrics && (
        <>
          <dl className="grid grid-cols-2 gap-3 lg:grid-cols-3">
            {(
              [
                ['Usaram no período', metrics.active, `de ${plural(metrics.accounts, 'conta', 'contas')}`],
                ['Contas novas', metrics.newAccounts, 'no período'],
                ['Casas', metrics.houses, `${metrics.sharedHouses} com 2 ou mais pessoas`],
              ] as const
            ).map(([label, value, note]) => (
              <div
                key={label}
                className={`${styles.card} flex flex-col first:col-span-2 lg:first:col-span-1`}
              >
                <dt className="text-muted text-sm">{label}</dt>
                <dd className="font-display text-4xl leading-tight">{value}</dd>
                <dd className="text-muted text-sm">{note}</dd>
              </div>
            ))}
          </dl>
          {metrics.tools.length ? (
            <div className="flex flex-col gap-3.5 lg:grid lg:grid-cols-2 lg:items-start">
              <Bars title="O que mais fazem" kind="action" tools={metrics.tools} />
              <Bars title="Telas mais abertas" kind="screen" tools={metrics.tools} />
            </div>
          ) : (
            <EmptyState
              title="Ainda sem registros"
              text="O uso começa a ser contado a partir desta versão e chega quando as pessoas abrem o app."
            />
          )}
          <Steps metrics={metrics} />
        </>
      )}
    </Screen>
  );
}
