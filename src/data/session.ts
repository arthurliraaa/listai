// Quem está usando o app e qual conjunto de dados está aberto: o do aparelho ou o da casa compartilhada.
import { mergeIntoHouse, type HouseData } from '../domain/household';
import type { Household, Remote, User } from './remote';
import { createStore, type KeyValue, type Store } from './store';
import { createSync, type SyncStatus } from './sync';
import { createUsage } from './usage';
import { COLLECTIONS } from '../domain/types';
import type { EventId } from '../domain/usage';

const CACHE_KEY = 'feira.sessao'; // última casa vista, para abrir sem internet
const LOCAL_KEY = 'feira.local';
const houseKey = (id: string) => `feira.casa.${id}`;

interface Options {
  storage: KeyValue;
  remote: Remote | null;
  newId: () => string;
}

export type Session = ReturnType<typeof createSession>;

export function createSession({ storage, remote, newId }: Options) {
  const listeners = new Set<() => void>();
  let user: User | null = null;
  let household: Household | null = null;
  let store: Store;
  let syncStatus: SyncStatus = 'ok';
  let version = 0; // muda a cada novidade; é o que faz as telas se atualizarem
  let sync: ReturnType<typeof createSync> | null = null;
  let cleanup: (() => void)[] = [];
  let timer: ReturnType<typeof setTimeout> | undefined;
  let ready = !remote; // já se sabe se há alguém logado
  const usage = remote && createUsage({ storage, send: (events) => remote.logUsage(events) });

  function emit() {
    version++;
    for (const fn of listeners) fn();
  }

  function readCache(): { user: User; household: Household } | null {
    try {
      return JSON.parse(storage.getItem(CACHE_KEY) ?? 'null');
    } catch {
      return null;
    }
  }

  function schedule(delay: number) {
    if (!sync) return;
    clearTimeout(timer);
    timer = setTimeout(() => void sync?.run(), delay);
  }

  function open(next: Household | null) {
    clearTimeout(timer);
    sync?.stop();
    for (const stop of cleanup) stop();
    sync = null;
    cleanup = [];
    household = next;
    syncStatus = 'ok';
    store = createStore({ storage, key: next ? houseKey(next.id) : LOCAL_KEY });
    if (next && remote) {
      sync = createSync({
        store,
        remote,
        householdId: next.id,
        onStatus: (status) => {
          syncStatus = status;
          emit();
        },
      });
      cleanup.push(remote.watch(next.id, () => schedule(300)));
    }
    cleanup.push(
      store.subscribe((source) => {
        if (source === 'local') schedule(600);
        emit();
      }),
    );
  }

  function remember() {
    if (user && household) storage.setItem(CACHE_KEY, JSON.stringify({ user, household }));
    else storage.removeItem(CACHE_KEY);
  }

  const server = () => {
    if (!remote) throw new Error('O compartilhamento não está configurado.');
    return remote;
  };

  /** Confere no servidor quem está logado e em qual casa. Sem internet, continua com o que já estava salvo. */
  async function refresh() {
    if (!remote) return;
    try {
      await identify(remote);
    } finally {
      if (!ready) {
        ready = true;
        emit();
      }
    }
    await sync?.run();
    if (user) void usage?.flush();
  }

  async function identify(remote: Remote) {
    const nextUser = await remote.user();
    const nextHousehold = nextUser ? await remote.household() : null;
    const before = JSON.stringify([user, household]);
    if (user && nextUser?.id !== user.id) usage?.clear();
    user = nextUser;
    if ((nextHousehold?.id ?? null) !== (household?.id ?? null)) {
      // O servidor diz que a pessoa não está mais na casa (foi removida): os dados dela saem do aparelho.
      const old = nextUser && household ? store : null;
      open(nextHousehold);
      old?.destroy();
    } else household = nextHousehold;
    remember();
    if (JSON.stringify([user, household]) !== before) emit();
  }

  /** Esquece a conta neste aparelho. Os dados da casa não ficam com quem saiu. */
  function forget() {
    const old = household ? store : null;
    user = null;
    usage?.clear();
    open(null);
    old?.destroy();
    remember();
    emit();
  }

  const cached = remote ? readCache() : null;
  user = cached?.user ?? null;
  if (user) ready = true;
  open(cached?.household ?? null);

  return {
    cloud: Boolean(remote),
    /** false enquanto ainda não se sabe se há alguém logado. */
    get ready() {
      return ready;
    },
    get user() {
      return user;
    },
    get household() {
      return household;
    },
    get store() {
      return store;
    },
    get syncStatus() {
      return syncStatus;
    },
    /** Nome de quem usa este aparelho, quando a casa tem mais gente. */
    get signature() {
      if (!household || household.members.length < 2) return null;
      return household.members.find((m) => m.userId === user?.id)?.name ?? null;
    },
    getVersion: () => version,
    subscribe(fn: () => void) {
      listeners.add(fn);
      return () => {
        listeners.delete(fn);
      };
    },
    refresh,
    syncNow: () => sync?.run() ?? Promise.resolve<SyncStatus>('ok'),
    /** Outra aba mudou o que está salvo. */
    reload(key: string) {
      if (key === store.key) store.reload();
    },

    async signIn(email: string, password: string) {
      await server().signIn(email, password);
      await refresh();
    },
    async signUp(email: string, password: string) {
      let { needsConfirmation } = await server().signUp(email, password);
      if (needsConfirmation) {
        // Com "Confirm email" desligado no painel, o Supabase deixa entrar sem confirmar, mas o cadastro não devolve
        // a sessão. Tentar entrar logo em seguida evita pedir uma confirmação que o projeto não exige.
        try {
          await server().signIn(email, password);
          needsConfirmation = false;
        } catch {
          // O projeto exige confirmar o e-mail: a pessoa recebe o aviso e entra depois do link.
        }
      }
      if (!needsConfirmation) await refresh();
      return { needsConfirmation };
    },
    googleEnabled: () => server().googleEnabled(),
    signInWithGoogle: () => server().signInWithGoogle(),
    resendConfirmation: (email: string) => server().resendConfirmation(email),
    requestPasswordReset: (email: string) => server().requestPasswordReset(email),
    updatePassword: (password: string) => server().updatePassword(password),
    async createHousehold(name: string, displayName: string) {
      await server().createHousehold(name, displayName);
      await refresh();
    },
    async joinHousehold(code: string, displayName: string) {
      await server().joinHousehold(code, displayName);
      await refresh();
    },
    createInvite() {
      if (!household) throw new Error('Entre em uma casa primeiro.');
      return server().createInvite(household.id);
    },

    async removeMember(userId: string) {
      if (!household) return;
      await server().removeMember(household.id, userId);
      await refresh();
    },
    async setMemberPermission(userId: string, allowed: boolean) {
      if (!household) return;
      await server().setMemberPermission(household.id, userId, allowed);
      await refresh();
    },

    /** O que ficou guardado só neste aparelho e pode ir para a casa. */
    localSummary() {
      const local = createStore({ storage, key: LOCAL_KEY });
      return {
        items: local.all('items').filter((i) => !i.deletedAt).length,
        prices: local.all('prices').filter((p) => !p.deletedAt).length,
        recipes: local.all('recipes').filter((r) => !r.deletedAt).length,
        plans: local.all('plans').filter((p) => !p.deletedAt).length,
      };
    },
    /** Copia o que está no aparelho para a casa, sem repetir o que a casa já tem. */
    async importLocal() {
      if (!sync) return { items: 0, prices: 0, recipes: 0, plans: 0 };
      const status = await sync.run();
      if (status === 'offline' || status === 'error')
        throw new Error('Sem conexão com o servidor. Tente de novo.');
      const local = createStore({ storage, key: LOCAL_KEY });
      const everything = (from: Store): HouseData => ({
        items: from.all('items'),
        events: from.all('events'),
        markets: from.all('markets'),
        products: from.all('products'),
        prices: from.all('prices'),
        recipes: from.all('recipes'),
        plans: from.all('plans'),
        planEntries: from.all('planEntries'),
        meals: from.all('meals'),
        budgets: from.all('budgets'),
      });
      const added = mergeIntoHouse(everything(local), everything(store), newId);
      store.save({ ...added });
      local.destroy();
      await sync?.run(); // se a conexão cair agora, tudo fica na fila
      return {
        items: added.items.length,
        prices: added.prices.length,
        recipes: added.recipes.length,
        plans: added.plans.length,
      };
    },
    discardLocal() {
      createStore({ storage, key: LOCAL_KEY }).destroy();
      emit();
    },

    /** Mudanças que ainda não chegaram ao servidor. */
    unsent: () => (household ? store.pendingCount() : 0),

    async leaveHousehold() {
      if (!household) return;
      const old = store;
      await server().leaveHousehold(household.id);
      open(null);
      old.destroy();
      remember();
      emit();
    },
    async signOut() {
      await server().signOut();
      forget();
    },
    /** Apaga a conta no servidor e tudo o que era dela neste aparelho. */
    async deleteAccount() {
      await server().deleteAccount();
      // A conta já não existe: encerrar a sessão pode falhar, e tanto faz.
      await server()
        .signOut()
        .catch(() => {});
      forget();
    },

    /** Conta o uso de uma ferramenta (só o nome dela). */
    track(event: EventId) {
      if (user) usage?.track(event);
    },
    isAdmin: () => (remote && user ? remote.isAdmin().catch(() => false) : Promise.resolve(false)),
    /** Envia antes o que este aparelho contou, para o painel não mostrar menos do que houve. */
    async adminMetrics(days: number) {
      await usage?.flush();
      return server().adminMetrics(days);
    },

    /** Tudo o que há na casa, para a pessoa guardar uma cópia. */
    exportData: () => ({
      app: 'Listaí',
      exportadoEm: new Date().toISOString(),
      casa: household?.name ?? null,
      pessoas: household?.members.map((m) => m.name) ?? [],
      ...Object.fromEntries(COLLECTIONS.map((c) => [c, store.all(c).filter((r) => !r.deletedAt)])),
    }),
  };
}
