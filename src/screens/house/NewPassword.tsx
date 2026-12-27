import { useState } from 'react';
import { useNavigate } from 'react-router';
import { useSession } from '../../ui/session';
import { useToast } from '../../ui/toastContext';
import { Account } from './Account';
import { CardForm, TextField } from './common';

/** Onde o link do e-mail de recuperação chega, já com a pessoa dentro da conta. */
export function NewPassword() {
  const session = useSession();
  const toast = useToast();
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  // Um link válido chega com o acesso no endereço; a conta pode levar um instante para abrir.
  const [fromLink] = useState(() => location.hash.includes('access_token'));

  async function submit() {
    if (password.length < 8) throw new Error('A senha precisa ter pelo menos 8 caracteres.');
    await session.updatePassword(password);
    toast('Senha trocada.');
    navigate('/casa', { replace: true });
  }

  if (!session.user)
    return fromLink ? (
      <p className="text-muted">Abrindo sua conta…</p>
    ) : (
      <>
        <p role="alert" className="text-berry-ink font-bold">
          Este link venceu ou já foi usado. Peça outro em "Esqueci a senha".
        </p>
        <Account />
      </>
    );

  return (
    <CardForm submit="Salvar senha" onSubmit={submit}>
      <TextField
        id="new-password"
        label="Nova senha"
        type="password"
        autoComplete="new-password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
      />
      <p className="text-muted px-1.5 text-sm">
        Mínimo de 8 caracteres, com letra minúscula, letra maiúscula, número e símbolo (por exemplo ! ou @).
      </p>
    </CardForm>
  );
}
