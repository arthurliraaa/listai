import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { savedInvite } from '../../data/invite';
import { markLinkSent } from '../../data/linkWait';
import { RemoteError } from '../../data/remote';
import { emailTypo, validEmail } from '../../domain/access';
import { Segmented } from '../../ui/parts';
import { useSession } from '../../ui/session';
import { styles } from '../../ui/styles';
import { CardForm, ErrorText, TextField } from './common';
import { GoogleButton } from './GoogleButton';
import { ForgotPassword, LinkSent, askLink, type SentLink } from './links';
import { PasswordRules } from './PasswordRules';
import { useTask } from './useTask';

const MODES = [
  { id: 'entrar', name: 'Entrar' },
  { id: 'criar', name: 'Criar conta' },
] as const;

/** Entrar ou criar a conta. */
export function Account() {
  const session = useSession();
  const [params] = useSearchParams();
  const [mode, setMode] = useState<(typeof MODES)[number]['id']>(
    params.get('modo') === 'criar' ? 'criar' : 'entrar',
  );
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const creating = mode === 'criar';

  const typo = creating ? emailTypo(email) : '';
  const [asked, setAsked] = useState('');
  const [unconfirmed, setUnconfirmed] = useState('');
  const [forgot, setForgot] = useState(false);
  const [sent, setSent] = useState<SentLink | null>(null);
  const resend = useTask();

  async function submit() {
    const to = email.trim();
    setUnconfirmed('');
    if (!to || !password) throw new Error('Preencha o e-mail e a senha.');
    if (!creating) {
      try {
        return await session.signIn(to, password);
      } catch (error) {
        if (error instanceof RemoteError && error.unconfirmed) setUnconfirmed(to);
        throw error;
      }
    }
    if (!validEmail(to)) throw new Error('Escreva um e-mail válido.');
    if (password.length < 8) throw new Error('A senha precisa ter pelo menos 8 caracteres.');
    // Um e-mail errado nunca recebe os links. Pergunta uma vez; quem insistir segue.
    if (typo && asked !== to) {
      setAsked(to);
      throw new Error('Confira o e-mail. Se estiver certo, toque de novo em "Criar conta".');
    }
    const result = await session.signUp(to, password);
    if (result.needsConfirmation) {
      markLinkSent('signup', to);
      setMode('entrar');
      setPassword('');
      setSent({ kind: 'signup', email: to });
    }
  }

  return (
    <>
      <p className="text-muted">
        {savedInvite()
          ? 'Você recebeu um convite. Entre ou crie sua conta para participar da casa.'
          : creating
            ? 'Crie sua conta. Depois é só dar um nome para a casa.'
            : 'Entre para ver a despensa e a lista da sua casa.'}
      </p>
      <Segmented label="Conta" options={MODES} value={mode} onChange={setMode} />
      <GoogleButton failed={params.has('error')} />
      <CardForm key={mode} submit={creating ? 'Criar conta' : 'Entrar'} onSubmit={submit}>
        <TextField
          id="email"
          label="E-mail"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        {typo && (
          <button type="button" className={`${styles.text} wrap-anywhere`} onClick={() => setEmail(typo)}>
            Usar {typo}
          </button>
        )}
        <TextField
          id="password"
          label="Senha"
          type="password"
          autoComplete={creating ? 'new-password' : 'current-password'}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        {creating && <PasswordRules password={password} />}
      </CardForm>
      {unconfirmed && !creating && (
        <button
          type="button"
          disabled={resend.busy}
          className={styles.text}
          onClick={() =>
            void resend.run(async () => {
              await askLink('signup', unconfirmed, session.resendConfirmation);
              setSent({ kind: 'signup', email: unconfirmed });
            })
          }
        >
          Reenviar o link de confirmação
        </button>
      )}
      <ErrorText message={resend.error} />
      {!creating && (
        <button type="button" className={styles.text} onClick={() => setForgot(true)}>
          Esqueci minha senha
        </button>
      )}
      {forgot && (
        <ForgotPassword
          email={email}
          onClose={() => setForgot(false)}
          onSent={(to) => {
            setForgot(false);
            setSent({ kind: 'recovery', email: to });
          }}
        />
      )}
      <Link to="/privacidade" className={styles.text}>
        Como cuidamos dos seus dados
      </Link>
      {sent && <LinkSent {...sent} onClose={() => setSent(null)} />}
    </>
  );
}
