// Entrada no app: abertura, conta, nova senha e a primeira casa. Quem não entrou só vê estas telas.
import { ChevronLeft } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { Logo } from '../ui/Logo';
import { Heading, Screen } from '../ui/layout';
import { styles } from '../ui/styles';
import { savedInvite } from '../data/invite';
import { Account } from './house/Account';
import { NewPassword } from './house/NewPassword';
import { Setup } from './house/Setup';

/** Enquanto não se sabe se há alguém logado. */
export function Splash() {
  return (
    <div role="status" className="flex h-dvh flex-col items-center justify-center gap-3">
      <span className="pop">
        <Logo size={84} />
      </span>
      <span className="arrive font-display text-3xl">Listaí</span>
      <span className="sr-only">Abrindo…</span>
    </div>
  );
}

export function EntryScreen({
  title,
  back,
  children,
}: {
  title: string;
  back?: boolean;
  children: ReactNode;
}) {
  return (
    <Screen
      title={title}
      header={
        <>
          {back ? (
            <Link to="/" aria-label="Voltar ao início" className={styles.round}>
              <ChevronLeft aria-hidden size={22} />
            </Link>
          ) : (
            <Logo size={42} />
          )}
          <Heading title={title} />
        </>
      }
    >
      {children}
    </Screen>
  );
}

export const SignIn = () => (
  <EntryScreen title="Sua conta" back={!savedInvite()}>
    <Account />
  </EntryScreen>
);
export const ResetPassword = () => (
  <EntryScreen title="Nova senha">
    <NewPassword />
  </EntryScreen>
);
export const FirstHouse = () => (
  <EntryScreen title="Sua casa">
    <Setup />
  </EntryScreen>
);
