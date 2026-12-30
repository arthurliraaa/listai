import { Link, useParams } from 'react-router';
import { artFor } from '../domain/catalog';
import { isoDate } from '../domain/dates';
import {
  consumeOne,
  expiryInfo,
  formatQuantity,
  setStatus,
  toggleOnList,
  updateItem,
  consumeLabel,
} from '../domain/items';
import { pricesFor, reference } from '../domain/prices';
import { LOCATION_NAMES, SECTOR_NAMES, STATUS_NAMES } from '../domain/sectors';
import { AlertSelect } from '../ui/AlertSelect';
import { Blob } from '../ui/Art';
import { BackLink, Heading, Screen } from '../ui/layout';
import { useMarkets } from '../ui/market';
import { EmptyState, LEVEL_TONE, STATUS_OPTIONS, Segmented, itemSummary } from '../ui/parts';
import { priceLabel, when } from '../ui/priceParts';
import { useSession } from '../ui/session';
import { styles, tones } from '../ui/styles';
import { useActions } from '../ui/useActions';

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-muted text-sm">{label}</dt>
      <dd className="font-extrabold wrap-anywhere">{value}</dd>
    </div>
  );
}

export function ItemDetail() {
  const { id = '' } = useParams();
  const session = useSession();
  const { change, setStatus: changeStatus } = useActions();
  const { nameOf } = useMarkets();
  const item = session.store.get('items', id);

  if (!item || item.deletedAt) {
    return (
      <Screen
        title="Item"
        nav
        header={
          <>
            <BackLink to="/despensa" label="Voltar à despensa" />
            <Heading title="Item" />
          </>
        }
      >
        <EmptyState title="Item não encontrado" text="Ele pode ter sido excluído por alguém da casa." />
      </Screen>
    );
  }

  const expiry = expiryInfo(item, isoDate());
  const last = reference(pricesFor(session.store.all('prices'), item, session.store.all('items')));
  const edit = `/editar/${encodeURIComponent(item.id)}`;

  return (
    <Screen
      title={item.name}
      header={
        <>
          <BackLink to="/despensa" label="Voltar à despensa" />
          <span className="flex-1" />
          <Link
            to={edit}
            className="bg-surface shadow-soft flex h-11.5 items-center rounded-full px-4.5 text-sm font-bold"
          >
            Editar
          </Link>
        </>
      }
    >
      <div className="flex flex-col items-center gap-1.5 text-center">
        <Blob name={artFor(item)} size={124} />
        <h1 className="text-3xl">{item.name}</h1>
        <p className="text-muted text-sm">{itemSummary(item)}</p>
      </div>

      {item.status !== 'falta' &&
        (expiry ? (
          <div className={`flex flex-col gap-2 rounded-[28px] px-5 py-4 ${tones[LEVEL_TONE[expiry.level]]}`}>
            <div className="flex items-baseline justify-between gap-2.5">
              <strong className="font-display text-xl font-semibold">{expiry.long}</strong>
              <span className="font-bold">{expiry.date}</span>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label htmlFor="alerta" className="text-sm font-bold">
                Alerta de validade
              </label>
              <AlertSelect
                id="alerta"
                className="bg-surface text-ink min-h-11 rounded-full px-3.5 text-sm font-bold"
                value={item.alertDays}
                onChange={(alertDays) =>
                  change(
                    [updateItem(item, { alertDays })],
                    alertDays === null ? 'Alerta desligado.' : 'Alerta atualizado.',
                  )
                }
              />
            </div>
          </div>
        ) : (
          <Link
            to={edit}
            className="border-muted flex items-center justify-between gap-2 rounded-[28px] border border-dashed px-5 py-4 text-sm"
          >
            <span>Validade não informada</span>
            <strong>Informar</strong>
          </Link>
        ))}

      <Segmented
        label="Situação em casa"
        options={STATUS_OPTIONS}
        value={item.status}
        onChange={(status) => changeStatus(item, status)}
      />

      <dl className={`${styles.card} grid grid-cols-2 gap-x-4 gap-y-3.5 max-[340px]:grid-cols-1`}>
        <Fact label="Quantidade" value={formatQuantity(item.quantity, item.unit) || 'Não informada'} />
        <Fact label="Onde fica" value={LOCATION_NAMES[item.location]} />
        <Fact label="Setor no mercado" value={SECTOR_NAMES[item.sector]} />
        <Fact label="Marca preferida" value={item.brand ?? 'Qualquer uma'} />
        {item.minQuantity !== null && (
          <Fact label="Ter sempre no mínimo" value={formatQuantity(item.minQuantity, item.minUnit)} />
        )}
        {last && (
          <>
            <Fact label="Último preço" value={priceLabel(last)} />
            <Fact label={last.kind === 'bought' ? 'Comprado em' : 'Visto em'} value={when(last, nameOf)} />
          </>
        )}
      </dl>

      <Link to={`/precos?tipo=${encodeURIComponent(item.name)}`} className={styles.text}>
        {last ? 'Ver histórico de preços' : 'Preços deste item'}
      </Link>

      {item.status === 'falta' ? (
        <button
          type="button"
          className={styles.primary}
          onClick={() => change([setStatus(item, 'tem')], `${item.name} voltou para casa.`)}
        >
          Já comprei
        </button>
      ) : (
        <div className="grid grid-cols-[2fr_1fr] gap-2.5">
          <button
            type="button"
            className={styles.primary}
            onClick={() => {
              const next = consumeOne(item);
              const message =
                next.status === 'falta'
                  ? `${item.name} acabou e foi para a lista.`
                  : next.status !== item.status
                    ? `Abaixo do mínimo: ${item.name} entrou na lista.`
                    : `${next.quantity === 1 ? 'Resta' : 'Restam'} ${formatQuantity(next.quantity, next.unit)}.`;
              change([next], message, 'used');
            }}
          >
            {consumeLabel(item)}
          </button>
          <button
            type="button"
            className={styles.danger}
            onClick={() =>
              change(
                [setStatus(item, 'falta')],
                `Desperdício registrado. ${item.name} foi para a lista.`,
                'wasted',
              )
            }
          >
            Estragou
          </button>
        </div>
      )}

      {item.status === 'tem' ? (
        <button
          type="button"
          className={styles.text}
          onClick={() =>
            change([toggleOnList(item, !item.onList)], item.onList ? 'Saiu da lista.' : 'Entrou na lista.')
          }
        >
          {item.onList ? 'Tirar da lista de compras' : 'Colocar na lista de compras'}
        </button>
      ) : (
        <p className="text-muted text-center text-sm">
          Está na lista de compras porque a situação é "{STATUS_NAMES[item.status].toLowerCase()}".
        </p>
      )}
    </Screen>
  );
}
