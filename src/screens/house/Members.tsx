import { CloudCheck, CloudUpload, DoorOpen, UserPlus } from 'lucide-react';
import { useState } from 'react';
import type { Member } from '../../data/remote';
import { canInvite, useSession } from '../../ui/session';
import { Sheet } from '../../ui/Sheet';
import { styles } from '../../ui/styles';
import { SYNC_TEXT, plural } from '../../ui/syncText';
import { useToast } from '../../ui/toastContext';
import { ErrorText, lostText } from './common';
import { hasLocal } from './local';
import { ActionRow, Group, RowBody, rowLine } from './rows';
import { useTask } from './useTask';

/** Oferece levar para a casa o que foi cadastrado só neste aparelho. */
function ImportLocal() {
  const session = useSession();
  const toast = useToast();
  const { busy, error, run } = useTask();
  const [confirming, setConfirming] = useState(false);
  const local = session.localSummary();
  if (!hasLocal(local)) return null;
  const describe = ({ items, prices, recipes, plans }: typeof local) =>
    [
      items && plural(items, 'item', 'itens'),
      prices && plural(prices, 'preço', 'preços'),
      recipes && plural(recipes, 'receita', 'receitas'),
      plans && plural(plans, 'feira', 'feiras'),
    ]
      .filter(Boolean)
      .join(', ') || 'nada novo';
  return (
    <div className={`${styles.card} flex flex-col gap-2.5`}>
      <h2>Levar o que estava neste aparelho?</h2>
      <p className="text-muted">
        Só neste aparelho: {describe(local)}. Itens, mercados, produtos e receitas que a casa já tiver não são
        repetidos.
      </p>
      <button
        type="button"
        disabled={busy}
        className={styles.primary}
        onClick={() =>
          void run(async () => {
            const added = await session.importLocal();
            toast(
              session.unsent()
                ? `Copiado: ${describe(added)}. O envio termina quando houver conexão.`
                : `Enviado para a casa: ${describe(added)}.`,
            );
          })
        }
      >
        Levar para a casa
      </button>
      <button
        type="button"
        disabled={busy}
        className={styles.text}
        onClick={() => {
          if (confirming) session.discardLocal();
          else setConfirming(true);
        }}
      >
        {confirming ? 'Toque de novo para apagar do aparelho' : 'Não levar e apagar do aparelho'}
      </button>
      <ErrorText message={error} />
    </div>
  );
}

/** Cria o convite e mostra o código e o link em um painel. */
function Invite() {
  const session = useSession();
  const toast = useToast();
  const { busy, error, run } = useTask();
  const [code, setCode] = useState('');
  const link = `${location.origin}/casa?convite=${code}`;
  const canShare = 'share' in navigator;

  async function share() {
    try {
      if (canShare)
        await navigator.share({ title: 'Listaí', text: 'Entre na nossa casa no Listaí:', url: link });
      else {
        await navigator.clipboard.writeText(link);
        toast('Link copiado.');
      }
    } catch (e) {
      if ((e as Error).name !== 'AbortError') toast('Copie o link pelo campo acima.');
    }
  }

  return (
    <div className="flex flex-col gap-2 py-3.5">
      <button
        type="button"
        disabled={busy}
        className={`${styles.primary} gap-2.5`}
        onClick={() =>
          void run(async () => {
            setCode(await session.createInvite());
            session.track('convidou');
          })
        }
      >
        <UserPlus aria-hidden size={20} />
        Convidar alguém
      </button>
      <ErrorText message={error} />
      {code && (
        <Sheet title="Convite para a casa" close="Fechar" onClose={() => setCode('')}>
          <p className="text-muted">
            Envie o link para quem mora ou faz a feira com você. A pessoa cria a conta e já entra na casa.
          </p>
          <input
            readOnly
            aria-label="Link do convite"
            className={`${styles.input} text-sm`}
            value={link}
            onFocus={(e) => e.target.select()}
          />
          <button type="button" className={styles.primary} onClick={() => void share()}>
            {canShare ? 'Enviar convite' : 'Copiar link'}
          </button>
          <p className="text-muted text-center text-sm">
            Ou diga o código <strong className="text-ink tracking-wider select-all">{code}</strong>. Vale por
            7 dias.
          </p>
        </Sheet>
      )}
    </div>
  );
}

/** Uma pessoa da casa. "Opções" só aparece para quem pode mudar algo a respeito dela. */
function MemberRow({ member }: { member: Member }) {
  const session = useSession();
  const { busy, error, run } = useTask();
  const [open, setOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const myId = session.user?.id;
  const me = session.household!.members.find((m) => m.userId === myId);
  const other = member.userId !== myId && member.role !== 'owner';
  const canRemove = other && Boolean(me?.canManage);
  const canGrant = canRemove && (me!.role === 'owner' || member.invitedBy === myId);
  const role =
    member.role === 'owner'
      ? 'Criou a casa'
      : member.canManage
        ? 'Pode convidar e remover pessoas'
        : 'Usa a despensa e a lista';
  return (
    <li className={rowLine}>
      <span
        aria-hidden
        className="bg-sage text-sage-ink flex size-11 shrink-0 items-center justify-center rounded-full text-lg font-extrabold"
      >
        {[...member.name.trim()][0]?.toLocaleUpperCase('pt-BR')}
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-base leading-snug font-bold wrap-anywhere">
          <strong>{member.name}</strong>
          {member.userId === myId ? ' (você)' : ''}
        </span>
        <span className="text-muted">{role}</span>
      </span>
      {canRemove && (
        <button
          type="button"
          aria-label={`Opções de ${member.name}`}
          className={`${styles.text} -mr-2.5 shrink-0`}
          onClick={() => setOpen(true)}
        >
          Opções
        </button>
      )}
      {open && (
        <Sheet
          title={member.name}
          close="Fechar"
          onClose={() => {
            setOpen(false);
            setConfirming(false);
          }}
        >
          {canGrant && (
            <label className={`${styles.card} flex min-h-16 items-center gap-3.5`}>
              <input
                type="checkbox"
                className="check size-7"
                aria-label={`${member.name} pode convidar e remover`}
                disabled={busy}
                checked={Boolean(member.canManage)}
                onChange={(e) => void run(() => session.setMemberPermission(member.userId, e.target.checked))}
              />
              <span className="flex flex-col">
                <strong>Pode convidar e remover</strong>
                <span className="text-muted text-sm">Chamar outras pessoas e tirar quem convidou.</span>
              </span>
            </label>
          )}
          <ErrorText message={error} />
          <button
            type="button"
            disabled={busy}
            className={styles.danger}
            onClick={() => {
              if (!confirming) setConfirming(true);
              else void run(() => session.removeMember(member.userId));
            }}
          >
            {confirming ? `Toque de novo para remover ${member.name}` : `Remover ${member.name} da casa`}
          </button>
        </Sheet>
      )}
    </li>
  );
}

/** Quem é da casa e o convite para mais gente. */
export function Members() {
  const session = useSession();
  const household = session.household!;
  const canManage = canInvite(session);
  return (
    <>
      <ImportLocal />
      <Group
        title="Pessoas"
        note={canManage ? undefined : 'Para convidar alguém, peça permissão a quem criou a casa.'}
      >
        <ul>
          {household.members.map((m) => (
            <MemberRow key={m.userId} member={m} />
          ))}
        </ul>
        {canManage && <Invite />}
      </Group>
    </>
  );
}

/** Se o que foi mudado aqui já chegou às outras pessoas. */
export function SyncRow() {
  const session = useSession();
  const { busy, run } = useTask();
  const waiting = session.unsent();
  const problem = SYNC_TEXT[session.syncStatus];
  const status =
    problem ??
    (waiting
      ? `${plural(waiting, 'mudança aguardando', 'mudanças aguardando')} envio.`
      : 'Tudo sincronizado');
  return (
    <div role="status" className={rowLine}>
      <RowBody
        Icon={problem || waiting ? CloudUpload : CloudCheck}
        title={status}
        detail={problem || waiting ? undefined : 'Todos da casa veem o mesmo que você.'}
      />
      <button
        type="button"
        disabled={busy}
        aria-label="Sincronizar agora"
        className={`${styles.text} -mr-2.5 shrink-0`}
        onClick={() => void run(() => session.syncNow())}
      >
        Atualizar
      </button>
    </div>
  );
}

export function LeaveHouse() {
  const session = useSession();
  const { busy, error, run } = useTask();
  const [asking, setAsking] = useState(false);
  const { name, members } = session.household!;
  const unsent = session.unsent();
  return (
    <>
      <ActionRow
        danger
        Icon={DoorOpen}
        title="Sair da casa"
        detail="Você deixa de ver a despensa e a lista."
        onClick={() => setAsking(true)}
      />
      {asking && (
        <Sheet title={`Sair de "${name}"?`} onClose={() => setAsking(false)}>
          <p>
            {members.length === 1
              ? 'Você é a única pessoa da casa: a despensa, a lista, os preços e as receitas serão apagados. Não dá para desfazer.'
              : 'Tudo continua com as outras pessoas. Para voltar, você vai precisar de um novo convite.'}
          </p>
          {members.length > 1 && unsent > 0 && <p>{lostText(unsent)}</p>}
          <ErrorText message={error} />
          <button
            type="button"
            disabled={busy}
            className={styles.danger}
            onClick={() => void run(() => session.leaveHousehold())}
          >
            {members.length === 1 ? 'Sair e apagar tudo' : 'Sair da casa'}
          </button>
        </Sheet>
      )}
    </>
  );
}
