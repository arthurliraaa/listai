// Links enviados por e-mail: confirmar o cadastro e criar outra senha.
import { useState } from 'react';
import { linkWait, markLinkSent, type LinkKind } from '../../data/linkWait';
import { mailTip, validEmail } from '../../domain/access';
import { Sheet } from '../../ui/Sheet';
import { useSession } from '../../ui/session';
import { CardForm, TextField } from './common';

export interface SentLink {
  kind: LinkKind;
  email: string;
}

/** Pede um link, respeitando o intervalo entre um pedido e outro. */
export async function askLink(kind: LinkKind, email: string, send: (email: string) => Promise<void>) {
  const wait = linkWait(kind, email);
  if (wait)
    throw new Error(
      `Já enviamos um link para esse e-mail. Espere ${wait} segundos para pedir outro; o que foi enviado continua valendo.`,
    );
  await send(email);
  markLinkSent(kind, email);
}

export function LinkSent({ kind, email, onClose }: SentLink & { onClose: () => void }) {
  const tip = mailTip(email);
  return (
    <Sheet title="Confira o seu e-mail" close="Entendi" onClose={onClose}>
      <p className="wrap-anywhere">
        {kind === 'recovery'
          ? `Se houver conta com ${email}, enviamos um link para criar outra senha.`
          : `Enviamos um link para ${email}. Toque nele para ativar a conta e depois é só entrar.`}
      </p>
      <p className="text-muted text-sm">
        Pode levar alguns minutos. Se não aparecer, olhe o Spam e a aba Promoções. {tip} Só o link mais
        recente funciona, e uma vez só.
      </p>
    </Sheet>
  );
}

export function ForgotPassword({
  email: initial,
  onSent,
  onClose,
}: {
  email: string;
  onSent: (email: string) => void;
  onClose: () => void;
}) {
  const session = useSession();
  const [email, setEmail] = useState(initial);
  return (
    <Sheet title="Criar nova senha" onClose={onClose}>
      <p className="text-muted">Enviamos um link para você criar outra senha, sem precisar da antiga.</p>
      <CardForm
        submit="Enviar link"
        onSubmit={async () => {
          const to = email.trim();
          if (!validEmail(to)) throw new Error('Escreva um e-mail válido.');
          await askLink('recovery', to, session.requestPasswordReset);
          onSent(to);
        }}
      >
        <TextField
          id="forgot-email"
          label="E-mail"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
      </CardForm>
    </Sheet>
  );
}
