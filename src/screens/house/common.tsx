import { LogOut } from 'lucide-react';
import { useState, type FormEvent, type InputHTMLAttributes, type ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { Field } from '../../ui/parts';
import { Sheet } from '../../ui/Sheet';
import { useSession } from '../../ui/session';
import { styles } from '../../ui/styles';
import { plural } from '../../ui/syncText';
import { ActionRow } from './rows';
import { useTask } from './useTask';

export function ErrorText({ message }: { message: string }) {
  return message ? (
    <p role="alert" className="text-berry-ink text-sm font-bold">
      {message}
    </p>
  ) : null;
}

export function TextField({
  id,
  label,
  ...props
}: { id: string; label: string } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <Field label={label} htmlFor={id}>
      <input id={id} className={`${styles.input} bg-bg! shadow-none!`} {...props} />
    </Field>
  );
}

/** Formulário em cartão que envia ao servidor e mostra o erro. */
export function CardForm({
  submit,
  onSubmit,
  children,
}: {
  submit: string;
  onSubmit: () => Promise<unknown>;
  children: ReactNode;
}) {
  const { busy, error, run } = useTask();
  return (
    <form
      noValidate
      className={`${styles.card} flex flex-col gap-3.5`}
      onSubmit={(e: FormEvent) => {
        e.preventDefault();
        void run(onSubmit);
      }}
    >
      {children}
      <ErrorText message={error} />
      <button type="submit" disabled={busy} className={styles.primary}>
        {submit}
      </button>
    </form>
  );
}

/** Sair da conta. Com mudanças por enviar, avisa antes. */
export function SignOut({ row = false }: { row?: boolean }) {
  const session = useSession();
  const navigate = useNavigate();
  const { busy, error, run } = useTask();
  const [asking, setAsking] = useState(false);
  const unsent = session.unsent();
  const leave = () =>
    void run(async () => {
      await session.signOut();
      void navigate('/', { replace: true });
    });
  const start = () => (unsent ? setAsking(true) : leave());
  return (
    <>
      {row ? (
        <ActionRow
          Icon={LogOut}
          title="Sair da conta"
          detail="A despensa e a lista continuam guardadas na casa."
          disabled={busy}
          onClick={start}
        />
      ) : (
        <button type="button" disabled={busy} className={styles.text} onClick={start}>
          Sair da conta
        </button>
      )}
      {!asking && <ErrorText message={error} />}
      {asking && (
        <Sheet title="Sair da conta?" onClose={() => setAsking(false)}>
          <p>{lostText(unsent)}</p>
          <ErrorText message={error} />
          <button type="button" disabled={busy} className={styles.danger} onClick={leave}>
            Sair mesmo assim
          </button>
        </Sheet>
      )}
    </>
  );
}

export const lostText = (unsent: number) =>
  `${plural(unsent, 'mudança ainda não enviada será perdida', 'mudanças ainda não enviadas serão perdidas')}. Conecte à internet e sincronize antes para não perder nada.`;
