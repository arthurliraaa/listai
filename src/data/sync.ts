// Envia o que está na fila e busca o que as outras pessoas da casa mudaram.
import { COLLECTIONS, type CollectionName } from '../domain/types';
import { isOffline, type Remote } from './remote';
import type { Store } from './store';

/** partial: algum registro foi recusado pelo servidor. */
export type SyncStatus = 'syncing' | 'ok' | 'offline' | 'partial' | 'error';

interface Options {
  store: Store;
  remote: Pick<Remote, 'push' | 'pull'>;
  householdId: string;
  onStatus?: (status: SyncStatus) => void;
}

export function createSync({ store, remote, householdId, onStatus = () => {} }: Options) {
  let running: Promise<SyncStatus> | null = null;
  let again = false;
  let stopped = false;

  async function send<C extends CollectionName>(c: C): Promise<number> {
    const queue = store.pending(c);
    if (!queue.length) return 0;
    try {
      await remote.push(c, queue, householdId);
      if (!stopped) store.acknowledge(c, queue);
      return 0;
    } catch (error) {
      if (isOffline(error)) throw error;
    }
    // O lote foi recusado: manda um por um, para um registro com problema não travar os outros.
    let refused = 0;
    for (const record of queue) {
      try {
        await remote.push(c, [record], householdId);
        if (!stopped) store.acknowledge(c, [record]);
      } catch (error) {
        if (isOffline(error)) throw error;
        refused++;
      }
    }
    return refused;
  }

  async function pass(): Promise<number> {
    let refused = 0;
    for (const c of COLLECTIONS) {
      refused += await send(c);
      const rows = await remote.pull(c, householdId);
      if (stopped) return 0;
      store.applyRemote(c, rows);
    }
    return refused;
  }

  async function loop(): Promise<SyncStatus> {
    let status: SyncStatus;
    try {
      let refused: number;
      do {
        again = false;
        refused = await pass();
      } while (again && !stopped);
      status = refused ? 'partial' : 'ok';
    } catch (error) {
      status = isOffline(error) ? 'offline' : 'error';
    }
    running = null;
    if (!stopped) onStatus(status);
    return status;
  }

  return {
    run(): Promise<SyncStatus> {
      if (stopped) return Promise.resolve('ok');
      if (running) {
        again = true;
        return running;
      }
      onStatus('syncing');
      running = loop();
      return running;
    },
    stop() {
      stopped = true;
    },
  };
}
