import type { Session } from '../../data/session';

/** Há algo guardado só neste aparelho, de antes de entrar em uma casa. */
export const hasLocal = (local: ReturnType<Session['localSummary']>) =>
  Object.values(local).some((count) => count > 0);
