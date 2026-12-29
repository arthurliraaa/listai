import { createContext, useContext, useSyncExternalStore } from 'react';
import type { Session } from '../data/session';

export const SessionContext = createContext<Session | null>(null);

/** A sessão atual. Quem chama é redesenhado quando os dados mudam. */
export function useSession(): Session {
  const session = useContext(SessionContext);
  if (!session) throw new Error('SessionContext não foi fornecido.');
  useSyncExternalStore(session.subscribe, session.getVersion);
  return session;
}

/** Quem criou a casa, ou recebeu essa permissão, pode chamar outras pessoas. */
export function canInvite(session: Session) {
  const me = session.household?.members.find((m) => m.userId === session.user?.id);
  return me?.canManage ?? me?.role === 'owner';
}
