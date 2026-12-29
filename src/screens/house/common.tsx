import { useState, type FormEvent, type InputHTMLAttributes, type ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { Field } from '../../ui/parts';
import { useSession } from '../../ui/session';
import { styles } from '../../ui/styles';
import { plural } from '../../ui/syncText';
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

export function SignOutButton() {
  const session = useSession();
  const navigate = useNavigate();
  const { busy, error, run } = useTask();
  const [confirming, setConfirming] = useState(false);
  const unsent = session.unsent();
  return (
    <>
      <button
        type="button"
        disabled={busy}
        className={styles.text}
        onClick={() => {
          if (unsent && !confirming) setConfirming(true);
          else
            void run(async () => {
              await session.signOut();
              void navigate('/', { replace: true });
            });
        }}
      >
        {confirming
          ? `${plural(unsent, 'mudança não enviada será perdida', 'mudanças não enviadas serão perdidas')}. Toque de novo para sair.`
          : 'Sair da conta'}
      </button>
      <ErrorText message={error} />
    </>
  );
}
