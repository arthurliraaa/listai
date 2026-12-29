import type { Member } from '../../data/remote';
import { useState } from 'react';
import { useSession } from '../../ui/session';
import { styles } from '../../ui/styles';
import { SYNC_TEXT, plural } from '../../ui/syncText';
import { useToast } from '../../ui/toastContext';
import { ErrorText, SignOutButton } from './common';
import { useTask } from './useTask';
import { hasLocal } from './local';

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

function Invite() {
  const session = useSession();
  const toast = useToast();
  const { busy, error, run } = useTask();
  const [code, setCode] = useState('');

  if (!code) {
    return (
      <>
        <button
          type="button"
          disabled={busy}
          className={styles.primary}
          onClick={() =>
            void run(async () => {
              setCode(await session.createInvite());
              session.track('convidou');
            })
          }
        >
          Convidar alguém
        </button>
        <ErrorText message={error} />
      </>
    );
  }

  const link = `${location.origin}/casa?convite=${code}`;
  async function share() {
    try {
      if (navigator.share)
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
    <div className={`${styles.card} flex flex-col gap-2.5`}>
      <h2>Convite</h2>
      <p className="font-display text-center text-3xl tracking-widest wrap-anywhere select-all">{code}</p>
      <p className="text-muted text-sm">Vale por 7 dias. Envie só para quem mora ou faz a feira com você.</p>
      <input
        readOnly
        aria-label="Link do convite"
        className="bg-bg min-h-12 w-full rounded-full px-4 text-sm"
        value={link}
        onFocus={(e) => e.target.select()}
      />
      <button type="button" className={styles.primary} onClick={() => void share()}>
        Enviar convite
      </button>
    </div>
  );
}

/** Uma pessoa da casa, com o que eu posso fazer a respeito dela. */
function MemberRow({ member }: { member: Member }) {
  const session = useSession();
  const { busy, error, run } = useTask();
  const [confirming, setConfirming] = useState(false);
  const myId = session.user?.id;
  const me = session.household!.members.find((m) => m.userId === myId);
  const other = member.userId !== myId && member.role !== 'owner';
  const canRemove = other && Boolean(me?.canManage);
  const canGrant = canRemove && (me!.role === 'owner' || member.invitedBy === myId);
  return (
    <li className="border-line flex min-h-13.5 flex-wrap items-center justify-between gap-x-2.5 border-b text-sm last:border-b-0">
      <strong>
        {member.name}
        {member.userId === myId ? ' (você)' : ''}
      </strong>
      <span className="text-muted">{member.role === 'owner' ? 'criou a casa' : ''}</span>
      {canGrant && (
        <label className="flex min-h-11 basis-full items-center gap-2.5">
          <input
            type="checkbox"
            className="check size-6"
            aria-label={`${member.name} pode convidar e remover`}
            disabled={busy}
            checked={Boolean(member.canManage)}
            onChange={(e) => void run(() => session.setMemberPermission(member.userId, e.target.checked))}
          />
          Pode convidar e remover
        </label>
      )}
      {canRemove && (
        <button
          type="button"
          disabled={busy}
          className={styles.textDanger}
          onClick={() => {
            if (!confirming) setConfirming(true);
            else void run(() => session.removeMember(member.userId));
          }}
        >
          {confirming ? `Toque de novo para remover ${member.name}` : `Remover ${member.name}`}
        </button>
      )}
      <ErrorText message={error} />
    </li>
  );
}

export function Members() {
  const session = useSession();
  const { busy, error, run } = useTask();
  const [confirming, setConfirming] = useState(false);
  const household = session.household!;
  const me = household.members.find((m) => m.userId === session.user?.id);
  const canManage = me?.canManage ?? me?.role === 'owner';
  const waiting = session.unsent();
  const status =
    SYNC_TEXT[session.syncStatus] ??
    (waiting
      ? `${plural(waiting, 'mudança aguardando', 'mudanças aguardando')} envio.`
      : 'Tudo sincronizado.');

  return (
    <>
      <ImportLocal />
      <ul className={`${styles.card} py-1!`}>
        {household.members.map((m) => (
          <MemberRow key={m.userId} member={m} />
        ))}
      </ul>
      {canManage ? (
        <Invite />
      ) : (
        <p className="text-muted text-center text-sm">
          Para convidar alguém, peça permissão a quem criou a casa.
        </p>
      )}
      <p role="status" className="text-muted text-center text-sm">
        {status}
      </p>
      <button type="button" className={styles.text} onClick={() => void run(() => session.syncNow())}>
        Sincronizar agora
      </button>
      <button
        type="button"
        disabled={busy}
        className={styles.textDanger}
        onClick={() => {
          if (!confirming) setConfirming(true);
          else void run(() => session.leaveHousehold());
        }}
      >
        {!confirming
          ? 'Sair da casa'
          : household.members.length === 1
            ? 'Você é a única pessoa: os dados serão apagados. Toque de novo.'
            : 'Toque de novo para sair da casa'}
      </button>
      <ErrorText message={error} />
      <SignOutButton />
    </>
  );
}
