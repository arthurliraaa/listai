import type { SyncStatus } from '../data/sync';

export const SYNC_TEXT: Partial<Record<SyncStatus, string>> = {
  offline: 'Sem conexão. As mudanças serão enviadas depois.',
  partial: 'Algumas mudanças não foram aceitas pelo servidor.',
  error: 'Não foi possível sincronizar agora.',
};

export const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
