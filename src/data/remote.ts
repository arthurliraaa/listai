// Única parte do app que fala com o Supabase.
import { createClient, type RealtimeChannel } from '@supabase/supabase-js';
import { TABLES, fromRow, toRow, type Row } from '../domain/rows';
import type { CollectionName, Collections } from '../domain/types';
import type { Metrics } from '../domain/usage';
import type { UsageCount } from './usage';

export interface User {
  id: string;
  email: string;
  /** Primeiro nome, quando a conta veio do Google. */
  name?: string;
}
export interface Member {
  userId: string;
  name: string;
  role: 'owner' | 'member';
  /** Pode convidar e remover. */
  canManage?: boolean;
  invitedBy?: string | null;
}
export interface Household {
  id: string;
  name: string;
  members: Member[];
}

export class RemoteError extends Error {
  readonly offline: boolean;
  /** A conta existe, mas falta abrir o link de confirmação. */
  readonly unconfirmed: boolean;
  constructor(message: string, offline: boolean, unconfirmed = false) {
    super(message);
    this.name = 'RemoteError';
    this.offline = offline;
    this.unconfirmed = unconfirmed;
  }
}
export const isOffline = (error: unknown) => error instanceof RemoteError && error.offline;

export interface Remote {
  user(): Promise<User | null>;
  signUp(email: string, password: string): Promise<{ needsConfirmation: boolean }>;
  signIn(email: string, password: string): Promise<void>;
  /** O Google está ligado no painel do Supabase? */
  googleEnabled(): Promise<boolean>;
  /** Leva o navegador ao Google; na volta, o app já abre com a conta. */
  signInWithGoogle(): Promise<void>;
  resendConfirmation(email: string): Promise<void>;
  signOut(): Promise<void>;
  requestPasswordReset(email: string): Promise<void>;
  updatePassword(password: string): Promise<void>;
  household(): Promise<Household | null>;
  createHousehold(name: string, displayName: string): Promise<void>;
  joinHousehold(code: string, displayName: string): Promise<void>;
  createInvite(householdId: string): Promise<string>;
  leaveHousehold(householdId: string): Promise<void>;
  removeMember(householdId: string, userId: string): Promise<void>;
  setMemberPermission(householdId: string, userId: string, allowed: boolean): Promise<void>;
  logUsage(events: UsageCount[]): Promise<void>;
  isAdmin(): Promise<boolean>;
  adminMetrics(days: number): Promise<Metrics>;
  deleteAccount(): Promise<void>;
  push<C extends CollectionName>(c: C, records: Collections[C][], householdId: string): Promise<void>;
  pull<C extends CollectionName>(c: C, householdId: string): Promise<Collections[C][]>;
  /** Avisa quando alguém da casa muda algo. Devolve a função que para de escutar. */
  watch(householdId: string, onChange: () => void): () => void;
}

const PAGE = 1000;
const MESSAGES: [RegExp, string][] = [
  [/invalid login credentials/i, 'E-mail ou senha incorretos.'],
  [/email not confirmed/i, 'Confirme seu e-mail pelo link que enviamos e tente entrar de novo.'],
  [/already registered/i, 'Esse e-mail já tem conta. Use "Entrar".'],
  [
    /password should|weak.?password/i,
    'Senha fraca. Use 8 ou mais caracteres, com letra minúscula, letra maiúscula, número e símbolo (por exemplo ! ou @).',
  ],
  [/should be different/i, 'A nova senha precisa ser diferente da anterior.'],
  [/sem_permissao/i, 'Você não tem permissão para isso.'],
  [/convite_invalido/i, 'Convite inválido ou vencido. Peça um novo.'],
  [/casa_cheia/i, 'Essa casa já atingiu o limite de pessoas.'],
  [/limite_de_casas/i, 'Você atingiu o limite de casas.'],
  [/could not find the function/i, 'O servidor ainda não foi atualizado para isso. Tente mais tarde.'],
  [/security purposes/i, 'Espere um minuto para pedir de novo. O último link enviado continua valendo.'],
  [
    /invalid.*email|email address .*invalid|validate email/i,
    'Esse e-mail não foi aceito. Confira se está certo.',
  ],
  [/error sending/i, 'Não conseguimos enviar o e-mail agora. Tente de novo mais tarde.'],
  [/rate limit|too many/i, 'Muitas tentativas. Espere alguns minutos.'],
];

function failure(error: unknown): RemoteError {
  const text = String((error as { message?: string })?.message ?? error);
  const offline = /failed to fetch|networkerror|load failed|fetch failed|network request failed/i.test(text);
  const known = MESSAGES.find(([re]) => re.test(text));
  const message = offline
    ? 'Sem conexão. Tente de novo quando a internet voltar.'
    : (known?.[1] ?? `Não deu certo: ${text}`);
  return new RemoteError(message, offline, /email not confirmed/i.test(text));
}

export function createRemote(url: string, key: string): Remote {
  const client = createClient(url, key);

  async function run<R extends { error: unknown }>(request: PromiseLike<R>): Promise<R> {
    let result: R;
    try {
      result = await request;
    } catch (error) {
      throw failure(error);
    }
    if (result.error) throw failure(result.error);
    return result;
  }
  async function rpc<T>(name: string, args?: Record<string, unknown>): Promise<T> {
    const { data } = await run(client.rpc(name, args));
    return data as T;
  }

  return {
    async user() {
      const { data } = await run(client.auth.getSession());
      const user = data.session?.user;
      if (!user) return null;
      const name = String((user.user_metadata as { full_name?: string }).full_name ?? '').split(' ')[0];
      return { id: user.id, email: user.email ?? '', ...(name && { name }) };
    },
    async signUp(email, password) {
      const emailRedirectTo = `${location.origin}/casa`;
      const { data } = await run(client.auth.signUp({ email, password, options: { emailRedirectTo } }));
      return { needsConfirmation: !data.session };
    },
    async signIn(email, password) {
      await run(client.auth.signInWithPassword({ email, password }));
    },
    async googleEnabled() {
      try {
        const reply = await fetch(`${url}/auth/v1/settings`, { headers: { apikey: key } });
        const settings = (await reply.json()) as { external?: { google?: boolean } };
        return reply.ok && settings.external?.google === true;
      } catch {
        return false;
      }
    },
    async signInWithGoogle() {
      const redirectTo = `${location.origin}/entrar`;
      const queryParams = { prompt: 'select_account' };
      await run(client.auth.signInWithOAuth({ provider: 'google', options: { redirectTo, queryParams } }));
    },
    async resendConfirmation(email) {
      const emailRedirectTo = `${location.origin}/casa`;
      await run(client.auth.resend({ type: 'signup', email, options: { emailRedirectTo } }));
    },
    async signOut() {
      // "local": encerra só a sessão deste aparelho.
      await run(client.auth.signOut({ scope: 'local' }));
    },
    async requestPasswordReset(email) {
      const redirectTo = `${location.origin}/casa/nova-senha`;
      await run(client.auth.resetPasswordForEmail(email, { redirectTo }));
    },
    async updatePassword(password) {
      await run(client.auth.updateUser({ password }));
    },
    async household() {
      const list = await rpc<Household[] | null>('my_households');
      return list?.[0] ?? null;
    },
    async createHousehold(name, displayName) {
      await rpc('create_household', { p_name: name, p_display_name: displayName });
    },
    async joinHousehold(code, displayName) {
      await rpc('join_household', { p_code: code, p_display_name: displayName });
    },
    createInvite: (householdId) => rpc<string>('create_invite', { p_household: householdId }),
    async leaveHousehold(householdId) {
      await rpc('leave_household', { p_household: householdId });
    },
    async removeMember(householdId, userId) {
      await rpc('remove_member', { p_household: householdId, p_user: userId });
    },
    async setMemberPermission(householdId, userId, allowed) {
      await rpc('set_member_permission', { p_household: householdId, p_user: userId, p_allowed: allowed });
    },
    async logUsage(events) {
      await rpc('log_usage', { p_events: events });
    },
    async isAdmin() {
      return (await rpc<boolean | null>('is_admin')) === true;
    },
    adminMetrics: (days) => rpc<Metrics>('admin_metrics', { p_days: days }),
    async deleteAccount() {
      await rpc('delete_my_account');
    },
    async push(c, records, householdId) {
      const rows = records.map((r) => toRow(c, r, householdId));
      await run(client.from(TABLES[c]).upsert(rows, { onConflict: 'id' }));
    },
    async pull(c, householdId) {
      const all: Row[] = [];
      for (let from = 0; ; from += PAGE) {
        const { data } = await run(
          client
            .from(TABLES[c])
            .select('*')
            .eq('household_id', householdId)
            .order('id')
            .range(from, from + PAGE - 1),
        );
        const rows = (data ?? []) as Row[];
        all.push(...rows);
        if (rows.length < PAGE) break;
      }
      return all.map((r) => fromRow(c, r));
    },
    watch(householdId, onChange) {
      let channel: RealtimeChannel = client.channel(`casa-${householdId}`);
      for (const table of Object.values(TABLES)) {
        channel = channel.on(
          'postgres_changes',
          { event: '*', schema: 'public', table, filter: `household_id=eq.${householdId}` },
          onChange,
        );
      }
      channel.subscribe();
      return () => {
        void client.removeChannel(channel);
      };
    },
  };
}
