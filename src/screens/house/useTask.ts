import { useState } from 'react';

/** Roda uma ação no servidor, travando os botões e guardando o erro para mostrar na tela. */
export function useTask() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function run(task: () => Promise<unknown>) {
    setBusy(true);
    setError('');
    try {
      await task();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return { busy, error, run };
}
