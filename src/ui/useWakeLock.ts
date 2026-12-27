import { useEffect } from 'react';

/** Mantém a tela acesa enquanto a compra está acontecendo. Onde o navegador não permite, nada muda. */
export function useWakeLock(active: boolean) {
  useEffect(() => {
    if (!active || !('wakeLock' in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let over = false;
    // O navegador solta a trava quando o app sai da frente; ao voltar, é preciso pedir de novo.
    const ask = () => {
      if (document.hidden) return;
      navigator.wakeLock.request('screen').then(
        (made) => {
          if (over) void made.release();
          else lock = made;
        },
        () => {}, // Bateria fraca ou permissão negada.
      );
    };
    document.addEventListener('visibilitychange', ask);
    ask();
    return () => {
      over = true;
      document.removeEventListener('visibilitychange', ask);
      void lock?.release();
    };
  }, [active]);
}
