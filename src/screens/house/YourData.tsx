import { ChartColumn, Download } from 'lucide-react';
import { useEffect, useState } from 'react';
import { isoDate } from '../../domain/dates';
import { useSession } from '../../ui/session';
import { ActionRow } from './rows';

/** Painel de quem administra o app. Quem decide é o servidor; aqui só aparece ou não o link. */
export function AdminLink() {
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
    <ActionRow
      to="/admin"
      Icon={ChartColumn}
      title="Uso do Listaí"
      detail="Só quem administra o app vê esta linha."
    />
  );
}

export function DownloadData() {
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
    <ActionRow
      Icon={Download}
      title="Baixar uma cópia dos dados"
      detail="Um arquivo com tudo o que está no app."
      onClick={download}
    />
  );
}
