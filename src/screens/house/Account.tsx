import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { savedInvite } from '../../data/invite';
import { Segmented } from '../../ui/parts';
import { useSession } from '../../ui/session';
import { styles } from '../../ui/styles';
import { useToast } from '../../ui/toastContext';
import { CardForm, ErrorText, TextField } from './common';
import { useTask } from './useTask';

const MODES = [
  { id: 'entrar', name: 'Entrar' },
  { id: 'criar', name: 'Criar conta' },
] as const;

/** Entrar ou criar a conta. */
export function Account() {
  const session = useSession();
  const toast = useToast();
  const [params] = useSearchParams();
  const [mode, setMode] = useState<(typeof MODES)[number]['id']>(
    params.get('modo') === 'criar' ? 'criar' : 'entrar',
  );
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const creating = mode === 'criar';

  const forgot = useTask();

  async function sendLink() {
    if (!email.trim()) throw new Error('Escreva seu e-mail no campo acima e toque de novo.');
    await session.requestPasswordReset(email.trim());
    toast(`Se houver conta com ${email.trim()}, enviamos um link para criar outra senha.`);
  }

  async function submit() {
    if (!email.trim() || !password) throw new Error('Preencha o e-mail e a senha.');
    if (!creating) return session.signIn(email.trim(), password);
    if (password.length < 8) throw new Error('A senha precisa ter pelo menos 8 caracteres.');
    const result = await session.signUp(email.trim(), password);
    if (result.needsConfirmation) {
      setMode('entrar');
      toast(`Enviamos um link para ${email.trim()}. Confirme e depois entre.`);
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
      <CardForm key={mode} submit={creating ? 'Criar conta' : 'Entrar'} onSubmit={submit}>
        <TextField
          id="email"
          label="E-mail"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <TextField
          id="password"
          label="Senha"
          type="password"
          autoComplete={creating ? 'new-password' : 'current-password'}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        {creating && (
          <p className="text-muted px-1.5 text-sm">
            Mínimo de 8 caracteres, com letra minúscula, letra maiúscula, número e símbolo (por exemplo ! ou
            @).
          </p>
        )}
      </CardForm>
      {!creating && (
        <button
          type="button"
          disabled={forgot.busy}
          className={styles.text}
          onClick={() => void forgot.run(sendLink)}
        >
          Esqueci a senha
        </button>
      )}
      <ErrorText message={forgot.error} />
    </>
  );
}
