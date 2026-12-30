import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { newId } from '../data/id';
import { artFor, guess } from '../domain/catalog';
import {
  BRAND_MAX,
  DEFAULT_ALERT_DAYS,
  NAME_MAX,
  createItem,
  findByName,
  remove,
  setStatus,
  updateItem,
  type ItemInput,
} from '../domain/items';
import { applyMinimum } from '../domain/minimum';
import {
  LOCATION_IDS,
  LOCATION_NAMES,
  SECTOR_IDS,
  SECTOR_NAMES,
  STATUS_IDS,
  UNITS,
  type LocationId,
  type SectorId,
  type Status,
} from '../domain/sectors';
import type { Item } from '../domain/types';
import { AlertSelect } from '../ui/AlertSelect';
import { Blob } from '../ui/Art';
import { BackLink, Heading, Screen } from '../ui/layout';
import { EmptyState, Field, STATUS_OPTIONS, Segmented, itemPath } from '../ui/parts';
import { useSession } from '../ui/session';
import { useLeave } from '../ui/useLeave';
import { styles } from '../ui/styles';
import { useToast } from '../ui/toastContext';
import { useActions } from '../ui/useActions';

export function NewItem() {
  const [params] = useSearchParams();
  const [round, setRound] = useState(0); // "salvar e adicionar outro" recomeça o formulário
  const status = STATUS_IDS.find((s) => s === params.get('status')) ?? 'tem';
  return <Form key={round} status={status} onAnother={() => setRound((n) => n + 1)} />;
}

export function EditItem() {
  const { id = '' } = useParams();
  return <Edit key={id} id={id} />;
}

function Edit({ id }: { id: string }) {
  const session = useSession();
  // Fotografia do item ao abrir: mudanças vindas de outras pessoas não apagam o que está sendo digitado.
  const [initial] = useState(() => session.store.get('items', id));
  if (!initial || initial.deletedAt) {
    return (
      <Screen
        title="Editar"
        header={
          <>
            <BackLink to="/despensa" label="Voltar à despensa" />
            <Heading title="Editar" />
          </>
        }
      >
        <EmptyState title="Item não encontrado" text="Ele pode ter sido excluído por alguém da casa." />
      </Screen>
    );
  }
  return <Form initial={initial} status={initial.status} />;
}

interface Values {
  name: string;
  sector: SectorId;
  location: LocationId;
  status: Status;
  quantity: string;
  unit: string;
  minQuantity: string;
  expiresOn: string;
  alertDays: number | null;
  brand: string;
}

const numberText = (n: number | null | undefined) =>
  n?.toLocaleString('pt-BR', { useGrouping: false, maximumFractionDigits: 3 }) ?? '';

function Form({ initial, status, onAnother }: { initial?: Item; status: Status; onAnother?: () => void }) {
  const session = useSession();
  const actions = useActions();
  const toast = useToast();
  const navigate = useNavigate();
  const leave = useLeave();
  const [values, setValues] = useState<Values>(() => ({
    name: initial?.name ?? '',
    sector: initial?.sector ?? 'mercearia',
    location: initial?.location ?? 'armario',
    status,
    quantity: numberText(initial?.quantity),
    unit: initial?.unit ?? initial?.minUnit ?? 'un',
    minQuantity: numberText(initial?.minQuantity),
    expiresOn: initial?.expiresOn ?? '',
    alertDays: initial ? initial.alertDays : DEFAULT_ALERT_DAYS,
    brand: initial?.brand ?? '',
  }));
  // Depois que a pessoa escolhe setor ou lugar, a sugestão automática não troca mais.
  const [touched, setTouched] = useState({ sector: Boolean(initial), location: Boolean(initial) });
  const [error, setError] = useState('');
  const [twin, setTwin] = useState<Item | null>(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  const set = <K extends keyof Values>(key: K, value: Values[K]) =>
    setValues((old) => ({ ...old, [key]: value }));

  function rename(name: string) {
    const hint = guess(name);
    setValues((old) => ({
      ...old,
      name,
      sector: hint && !touched.sector ? hint.sector : old.sector,
      location: hint && !touched.location ? hint.location : old.location,
    }));
  }

  function save(another: boolean) {
    setError('');
    try {
      const data: ItemInput = {
        ...values,
        minUnit: values.unit,
        expiresOn: values.expiresOn || null,
      };
      let saved: Item;
      if (initial) {
        const current = session.store.get('items', initial.id);
        if (!current || current.deletedAt) throw new Error('Este item foi excluído por alguém da casa.');
        // A mudança de situação segue a mesma regra do botão (por exemplo, "falta" limpa quantidade e validade).
        const changed = values.status !== current.status;
        const base = changed ? setStatus(current, values.status) : current;
        saved = updateItem(
          base,
          changed && values.status === 'falta' ? { ...data, quantity: null, expiresOn: null } : data,
        );
      } else {
        saved = createItem(data, { id: newId() });
        const same = findByName(session.store.all('items'), saved.name);
        if (same && twin?.id !== same.id) {
          setTwin(same);
          return;
        }
      }
      const chosen = saved.status;
      saved = applyMinimum(saved);
      if (!actions.save([saved])) return;
      toast(
        saved.status === chosen
          ? `${saved.name} salvo.`
          : `${saved.name} salvo. Está abaixo do mínimo e entrou na lista.`,
      );
      if (!initial) session.track('adicionou');
      if (another) onAnother?.();
      else if (initial) leave(itemPath(saved), true);
      else navigate('/despensa', { replace: true });
    } catch (e) {
      setError((e as Error).message);
    }
  }

  function destroy() {
    if (!confirmingDelete) {
      setConfirmingDelete(true);
      return;
    }
    const current = initial && session.store.get('items', initial.id);
    if (current) actions.change([remove(current)], `${current.name} excluído.`);
    navigate('/despensa', { replace: true });
  }

  const title = initial ? 'Editar' : 'Novo item';

  return (
    <Screen
      title={title}
      header={
        <>
          <BackLink to={initial ? itemPath(initial) : '/despensa'} label="Voltar" />
          <Heading title={title} />
        </>
      }
    >
      <form
        noValidate
        className="flex flex-col gap-3.5"
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          save(false);
        }}
      >
        <div className="grid grid-cols-[auto_1fr] items-end gap-3">
          <Blob name={artFor(values)} size={44} />
          <Field label="Nome" htmlFor="name">
            <input
              id="name"
              className={styles.input}
              maxLength={NAME_MAX}
              autoComplete="off"
              placeholder="Ex.: Molho de tomate"
              value={values.name}
              onChange={(e) => rename(e.target.value)}
            />
          </Field>
        </div>

        <div className="grid grid-cols-2 gap-3 max-[340px]:grid-cols-1">
          <Field label="Setor no mercado" htmlFor="sector">
            <select
              id="sector"
              className={styles.input}
              value={values.sector}
              onChange={(e) => {
                setTouched((t) => ({ ...t, sector: true }));
                set('sector', e.target.value as SectorId);
              }}
            >
              {SECTOR_IDS.map((id) => (
                <option key={id} value={id}>
                  {SECTOR_NAMES[id]}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Onde fica" htmlFor="location">
            <select
              id="location"
              className={styles.input}
              value={values.location}
              onChange={(e) => {
                setTouched((t) => ({ ...t, location: true }));
                set('location', e.target.value as LocationId);
              }}
            >
              {LOCATION_IDS.map((id) => (
                <option key={id} value={id}>
                  {LOCATION_NAMES[id]}
                </option>
              ))}
            </select>
          </Field>
        </div>

        <div className="flex flex-col gap-1.5">
          <span className={styles.label}>Situação</span>
          <Segmented
            label="Situação"
            options={STATUS_OPTIONS}
            value={values.status}
            onChange={(s) => set('status', s)}
          />
        </div>

        <div className="grid grid-cols-2 gap-3 max-[340px]:grid-cols-1">
          <Field label="Quantidade" htmlFor="quantity">
            <input
              id="quantity"
              className={styles.input}
              inputMode="decimal"
              placeholder="Opcional"
              value={values.quantity}
              onChange={(e) => set('quantity', e.target.value)}
            />
          </Field>
          <Field label="Unidade" htmlFor="unit">
            <select
              id="unit"
              className={styles.input}
              value={values.unit}
              onChange={(e) => set('unit', e.target.value)}
            >
              {UNITS.map((u) => (
                <option key={u}>{u}</option>
              ))}
            </select>
          </Field>
        </div>

        <details open={!!initial?.minQuantity}>
          <summary className="text-accent min-h-11 cursor-pointer content-center text-sm font-extrabold">
            Repor sozinho (opcional)
          </summary>
          <div className="flex flex-col gap-1.5">
            <Field label="Quanto ter sempre em casa" htmlFor="minimum">
              <input
                id="minimum"
                className={styles.input}
                inputMode="decimal"
                placeholder="Ex.: 2"
                value={values.minQuantity}
                onChange={(e) => set('minQuantity', e.target.value)}
              />
            </Field>
            <p className="text-muted text-sm">
              Com menos que isso, entra na lista. Preencha também a quantidade que há agora.
            </p>
          </div>
        </details>

        <Field label="Validade (opcional)" htmlFor="expires">
          <input
            id="expires"
            type="date"
            className={styles.input}
            value={values.expiresOn}
            onChange={(e) => set('expiresOn', e.target.value)}
          />
        </Field>
        {values.expiresOn && (
          <Field label="Alerta de validade (opcional)" htmlFor="alert">
            <AlertSelect
              id="alert"
              className={styles.input}
              value={values.alertDays}
              onChange={(d) => set('alertDays', d)}
            />
          </Field>
        )}

        <Field label="Marca preferida" htmlFor="brand">
          <input
            id="brand"
            className={styles.input}
            maxLength={BRAND_MAX}
            placeholder="Opcional"
            value={values.brand}
            onChange={(e) => set('brand', e.target.value)}
          />
        </Field>

        {(error || twin) && (
          <p role="alert" className="text-berry-ink text-sm font-bold">
            {error || (
              <>
                Já existe "{twin!.name}" na despensa.{' '}
                <Link to={itemPath(twin!)} className="underline">
                  Abrir
                </Link>{' '}
                ou toque em salvar de novo para criar outro.
              </>
            )}
          </p>
        )}

        <button type="submit" className={styles.primary}>
          Salvar
        </button>
        {initial ? (
          <button type="button" className={styles.textDanger} onClick={destroy}>
            {confirmingDelete ? 'Toque de novo para excluir' : 'Excluir item'}
          </button>
        ) : (
          <button type="button" className={styles.text} onClick={() => save(true)}>
            Salvar e adicionar outro
          </button>
        )}
      </form>
    </Screen>
  );
}
