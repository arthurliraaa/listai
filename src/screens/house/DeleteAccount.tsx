import { Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { useSession } from '../../ui/session';
import { Sheet } from '../../ui/Sheet';
import { styles } from '../../ui/styles';
import { useToast } from '../../ui/toastContext';
import { ErrorText } from './common';
import { ActionRow } from './rows';
import { useTask } from './useTask';

export function DeleteAccount({ row = false }: { row?: boolean }) {
  const session = useSession();
  const toast = useToast();
  const navigate = useNavigate();
  const { busy, error, run } = useTask();
  const [asking, setAsking] = useState(false);
  const house = session.household;
  const alone = house?.members.length === 1;

  return (
    <>
      {row ? (
        <ActionRow
          danger
          Icon={Trash2}
          title="Excluir minha conta"
          detail="Apaga sua conta para sempre."
          onClick={() => setAsking(true)}
        />
      ) : (
        <button type="button" className={styles.textDanger} onClick={() => setAsking(true)}>
          Excluir minha conta
        </button>
      )}
      {asking && (
        <Sheet title="Excluir a conta?" onClose={() => setAsking(false)}>
          <p>
            {!house
              ? 'Sua conta será apagada.'
              : alone
                ? `Você é a única pessoa em "${house.name}": a despensa, a lista, os preços e as receitas serão apagados junto com a conta.`
                : `Sua conta será apagada e você sai de "${house.name}". Os dados da casa continuam com as outras pessoas.`}{' '}
            <strong>Não dá para desfazer.</strong>
          </p>
          <ErrorText message={error} />
          <button
            type="button"
            disabled={busy}
            className={styles.danger}
            onClick={() =>
              void run(async () => {
                await session.deleteAccount();
                void navigate('/', { replace: true });
                toast('Conta excluída.');
              })
            }
          >
            Excluir para sempre
          </button>
        </Sheet>
      )}
    </>
  );
}
