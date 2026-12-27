import { useState } from 'react';
import { useLocation } from 'react-router';
import { BackLink, Heading, Screen } from '../../ui/layout';
import { Segmented } from '../../ui/parts';
import { useSession } from '../../ui/session';
import { styles } from '../../ui/styles';
import { plural } from '../../ui/syncText';
import { SIZES, THEMES, getSize, getTheme, setSize, setTheme } from '../../ui/theme';
import { Account } from './Account';
import { Members } from './Members';
import { NewPassword } from './NewPassword';
import { Setup } from './Setup';

function Appearance() {
  const [theme, setCurrent] = useState(getTheme);
  const [size, setCurrentSize] = useState(getSize);
  return (
    <div className="flex flex-col gap-1.5">
      <span className={styles.label}>Aparência</span>
      <Segmented
        label="Aparência"
        options={THEMES}
        value={theme}
        onChange={(next) => {
          setTheme(next);
          setCurrent(next);
        }}
      />
      <span className={`${styles.label} pt-1.5`}>Letras</span>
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
  );
}

export function House() {
  const session = useSession();
  const { user, household } = session;
  const { pathname } = useLocation();
  const title = household?.name ?? 'Casa';

  return (
    <Screen
      title={title}
      nav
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
      {session.cloud && pathname === '/casa/nova-senha' ? (
        <NewPassword />
      ) : !session.cloud ? (
        <div className={`${styles.card} flex flex-col gap-2.5`}>
          <h2>Dados neste aparelho</h2>
          <p className="text-muted">
            Para compartilhar com as pessoas da casa, é preciso ligar o app a um projeto Supabase. O passo a
            passo está no arquivo docs/supabase.md.
          </p>
        </div>
      ) : !user ? (
        <Account />
      ) : !household ? (
        <Setup />
      ) : (
        <Members key={household.id} />
      )}
      <Appearance />
    </Screen>
  );
}
