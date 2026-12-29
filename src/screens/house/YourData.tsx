import { ChevronRight } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { isoDate } from '../../domain/dates';
import { useSession } from '../../ui/session';
import { styles } from '../../ui/styles';
import { DeleteAccount } from './DeleteAccount';

/** Painel de quem administra o app. Quem decide é o servidor; aqui só aparece ou não o link. */
function AdminLink() {
  const session = useSession();
  const [admin, setAdmin] = useState(false);
  useEffect(() => {
    let open = true;
    void session.isAdmin().then((yes) => open && setAdmin(yes));
    return () => {
      open = false;
    };
  }, [session]);
  if (!admin) return null;
  return (
    <Link to="/admin" className={`${styles.card} flex min-h-14 items-center justify-between gap-3 font-bold`}>
      Uso do Listaí
      <ChevronRight aria-hidden size={20} />
    </Link>
  );
}

/** Cópia dos dados e exclusão da conta. */
export function YourData() {
  const session = useSession();

  function download() {
    const file = new Blob([JSON.stringify(session.exportData(), null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(file);
    const link = document.createElement('a');
    link.href = url;
    link.download = `listai-${isoDate()}.json`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  }

  return (
    <>
      <AdminLink />
      <section className="flex flex-col gap-1.5 pt-2">
        <h2>Seus dados</h2>
        {session.cloud && (
          <p className="text-muted text-sm">
            Contamos apenas quais ferramentas são usadas, para melhorar o app. Nunca o que está escrito nelas.
          </p>
        )}
        <button type="button" className={styles.text} onClick={download}>
          Baixar uma cópia dos dados
        </button>
        {session.cloud && <DeleteAccount />}
      </section>
    </>
  );
}
