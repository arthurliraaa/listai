import { CircleQuestionMark, UserRound } from 'lucide-react';
import { useState } from 'react';
import { BackLink, Heading, Screen } from '../../ui/layout';
import { Segmented } from '../../ui/parts';
import { canInvite, useSession } from '../../ui/session';
import { styles } from '../../ui/styles';
import { plural } from '../../ui/syncText';
import { SIZES, THEMES, getSize, getTheme, setSize, setTheme } from '../../ui/theme';
import { Tutorial } from '../../ui/Tutorial';
import { SignOut } from './common';
import { DeleteAccount } from './DeleteAccount';
import { LeaveHouse, Members, SyncRow } from './Members';
import { ActionRow, Group, RowBody, rowLine } from './rows';
import { AdminLink, DownloadData } from './YourData';

function Appearance() {
  const [theme, setCurrent] = useState(getTheme);
  const [size, setCurrentSize] = useState(getSize);
  return (
    <Group title="Aparência">
      <div className="flex flex-col gap-3.5 py-3.5 [&_[role=group]]:bg-bg [&_[role=group]]:shadow-none">
        <div className="flex flex-col gap-1.5">
          <span className={styles.label}>Tema</span>
          <Segmented
            label="Tema"
            options={THEMES}
            value={theme}
            onChange={(next) => {
              setTheme(next);
              setCurrent(next);
            }}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <span className={styles.label}>Letras</span>
          <Segmented
            label="Letras"
            options={SIZES}
            value={size}
            onChange={(next) => {
              setSize(next);
              setCurrentSize(next);
            }}
          />
        </div>
      </div>
    </Group>
  );
}

function Help() {
  const session = useSession();
  const [open, setOpen] = useState(false);
  return (
    <Group title="Ajuda">
      <ActionRow
        Icon={CircleQuestionMark}
        title="Como usar o Listaí"
        detail="Quatro passos rápidos, com exemplos para tocar."
        onClick={() => setOpen(true)}
      />
      {open && <Tutorial canInvite={canInvite(session)} onClose={() => setOpen(false)} />}
    </Group>
  );
}

/** A casa, as pessoas dela e os ajustes. O que apaga ou desliga algo fica por último. */
export function House() {
  const session = useSession();
  const { household } = session;
  const title = household?.name ?? 'Casa';

  return (
    <Screen
      title={title}
      nav
      wide
      header={
        <>
          <BackLink to="/" label="Voltar ao início" />
          <Heading
            title={title}
            subtitle={household ? plural(household.members.length, 'pessoa', 'pessoas') : null}
          />
        </>
      }
    >
      <div className="flex flex-col gap-6 lg:grid lg:grid-cols-2 lg:items-start lg:gap-8">
        <div className="flex min-w-0 flex-col gap-6">
          {household ? (
            <Members key={household.id} />
          ) : (
            <div className={`${styles.card} flex flex-col gap-2.5`}>
              <h2>Dados neste aparelho</h2>
              <p className="text-muted">
                Para compartilhar com as pessoas da casa, é preciso ligar o app a um projeto Supabase. O passo
                a passo está no arquivo docs/supabase.md.
              </p>
            </div>
          )}
          <Appearance />
          <Help />
        </div>
        <div className="flex min-w-0 flex-col gap-6">
          <Group
            title={session.cloud ? 'Conta e dados' : 'Seus dados'}
            note={
              session.cloud
                ? 'Contamos apenas quais ferramentas são usadas, para melhorar o app. Nunca o que está escrito nelas.'
                : undefined
            }
          >
            {session.user && (
              <div className={rowLine}>
                <RowBody Icon={UserRound} title={session.user.email} detail="Conta em uso neste aparelho" />
              </div>
            )}
            {household && <SyncRow />}
            <AdminLink />
            <DownloadData />
            {session.cloud && <SignOut row />}
          </Group>
          {session.cloud && (
            <Group title="Sair da casa ou excluir">
              {household && <LeaveHouse />}
              <DeleteAccount row />
            </Group>
          )}
        </div>
      </div>
    </Screen>
  );
}
