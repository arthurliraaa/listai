import { useState } from 'react';
import { BackLink, Heading, Screen } from '../../ui/layout';
import { Segmented } from '../../ui/parts';
import { useSession } from '../../ui/session';
import { styles } from '../../ui/styles';
import { plural } from '../../ui/syncText';
import { THEMES, getTheme, setTheme } from '../../ui/theme';
import { Account } from './Account';
import { Members } from './Members';
import { Setup } from './Setup';

function Appearance() {
  const [theme, setCurrent] = useState(getTheme);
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
    </div>
  );
}

export function House() {
  const session = useSession();
  const { user, household } = session;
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
      {!session.cloud ? (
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
