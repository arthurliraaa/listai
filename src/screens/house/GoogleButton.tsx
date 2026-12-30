import { useEffect, useState } from 'react';
import { useSession } from '../../ui/session';
import { ErrorText } from './common';
import { useTask } from './useTask';

/** Entrar com o Google. Só aparece quando o Google está ligado no servidor. */
export function GoogleButton({ failed }: { failed: boolean }) {
  const session = useSession();
  const [on, setOn] = useState(false);
  const { busy, error, run } = useTask();
  useEffect(() => {
    let here = true;
    void session.googleEnabled().then((enabled) => here && setOn(enabled));
    return () => {
      here = false;
    };
  }, [session]);

  const back = failed ? 'Não foi possível entrar com o Google. Tente de novo ou use e-mail e senha.' : '';
  if (!on) return <ErrorText message={back} />;
  return (
    <>
      <button
        type="button"
        disabled={busy}
        className="press border-edge flex min-h-13.5 items-center justify-center gap-3 rounded-full border bg-white px-5 font-extrabold text-[#1f1f1f]"
        onClick={() => void run(() => session.signInWithGoogle())}
      >
        <svg aria-hidden viewBox="0 0 48 48" width="20" height="20">
          <path
            fill="#EA4335"
            d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.7 13.3l7.9 6.1C12.5 13.6 17.8 9.5 24 9.5z"
          />
          <path
            fill="#4285F4"
            d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.4c-.5 2.9-2.2 5.3-4.6 6.9l7.4 5.7c4.3-4 6.9-9.9 6.9-17.1z"
          />
          <path
            fill="#FBBC05"
            d="M10.6 28.6c-.5-1.4-.8-2.9-.8-4.6s.3-3.2.8-4.6l-7.9-6.1C1 16.6 0 20.2 0 24s1 7.4 2.7 10.7l7.9-6.1z"
          />
          <path
            fill="#34A853"
            d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.4-5.7c-2.1 1.4-4.8 2.2-8.5 2.2-6.2 0-11.5-4.1-13.4-9.7l-7.9 6.1C6.6 42.6 14.6 48 24 48z"
          />
        </svg>
        Continuar com o Google
      </button>
      <ErrorText message={error || back} />
      <p className="text-muted flex items-center gap-3 text-sm before:h-px before:flex-1 before:bg-current before:opacity-30 after:h-px after:flex-1 after:bg-current after:opacity-30">
        ou com e-mail e senha
      </p>
    </>
  );
}
