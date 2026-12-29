import { useSyncExternalStore } from 'react';

// Mesma largura do `lg:` do Tailwind.
const query = matchMedia('(min-width: 64rem)');
const subscribe = (notify: () => void) => {
  query.addEventListener('change', notify);
  return () => query.removeEventListener('change', notify);
};

/** Tela de computador: menu na lateral em vez de barra embaixo. */
export const useDesktop = () => useSyncExternalStore(subscribe, () => query.matches);
