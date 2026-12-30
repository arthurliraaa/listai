import { useState } from 'react';
import { forgetInvite, savedInvite } from '../../data/invite';
import { useSession } from '../../ui/session';
import { CardForm, SignOut, TextField } from './common';
import { DeleteAccount } from './DeleteAccount';

function CreateHouse() {
  const session = useSession();
  const [house, setHouse] = useState('');
  const [name, setName] = useState(session.user?.name ?? '');
  return (
    <CardForm
      submit="Criar casa"
      onSubmit={async () => {
        if (!house.trim() || !name.trim()) throw new Error('Preencha o nome da casa e o seu nome.');
        await session.createHousehold(house.trim(), name.trim());
        forgetInvite();
      }}
    >
      <h2>Criar a casa</h2>
      <TextField
        id="house-name"
        label="Nome da casa"
        maxLength={60}
        placeholder="Ex.: Nossa casa"
        value={house}
        onChange={(e) => setHouse(e.target.value)}
      />
      <TextField
        id="my-name-new"
        label="Seu nome"
        maxLength={40}
        autoComplete="given-name"
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
    </CardForm>
  );
}

function JoinHouse() {
  const session = useSession();
  const [code, setCode] = useState(savedInvite);
  const [name, setName] = useState(session.user?.name ?? '');
  return (
    <CardForm
      submit="Entrar na casa"
      onSubmit={async () => {
        if (!code.trim() || !name.trim()) throw new Error('Preencha o convite e o seu nome.');
        await session.joinHousehold(code.trim().toUpperCase(), name.trim());
        forgetInvite();
      }}
    >
      <h2>Entrar com convite</h2>
      <TextField
        id="code"
        label="Código do convite"
        maxLength={16}
        autoCapitalize="characters"
        autoComplete="off"
        value={code}
        onChange={(e) => setCode(e.target.value)}
      />
      <TextField
        id="my-name"
        label="Seu nome"
        maxLength={40}
        autoComplete="given-name"
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
    </CardForm>
  );
}

/** Conta criada, mas ainda sem casa. */
export function Setup() {
  const session = useSession();
  const invited = Boolean(savedInvite());
  return (
    <>
      <p className="text-muted wrap-anywhere">
        Você entrou como {session.user?.email}. Falta só a casa: crie uma ou entre na de quem convidou você.
      </p>
      {invited ? (
        <>
          <JoinHouse />
          <CreateHouse />
        </>
      ) : (
        <>
          <CreateHouse />
          <JoinHouse />
        </>
      )}
      <SignOut />
      <DeleteAccount />
    </>
  );
}
