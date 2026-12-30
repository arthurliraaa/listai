// Imita as chamadas HTTP do Supabase. O app usa a biblioteca verdadeira; só a rede é simulada.
// As regras de acesso do banco são testadas à parte, em supabase/tests.
import { randomUUID } from 'node:crypto';
import type { BrowserContext } from '@playwright/test';
import { TABLES } from '../../src/domain/rows';

const HOST = 'https://fake.supabase.co';

interface Row {
  id: string;
  household_id: string;
  changed_at: string;
  [key: string]: unknown;
}
interface House {
  id: string;
  name: string;
  members: {
    userId: string;
    name: string;
    role: 'owner' | 'member';
    canManage?: boolean;
    invitedBy?: string;
  }[];
}

/**
 * Como o projeto trata o cadastro:
 * - session: já devolve a sessão (e-mail confirmado automaticamente);
 * - unverified: não devolve a sessão, mas deixa entrar sem confirmar o e-mail;
 * - confirm: exige o link de confirmação antes da primeira entrada.
 */
export type SignupMode = 'session' | 'unverified' | 'confirm';

export function createFakeSupabase(mode: SignupMode = 'session', google = false) {
  const resent: string[] = [];
  const users = new Map<string, { id: string; password: string }>();
  const houses = new Map<string, House>();
  const invites = new Map<string, string>();
  const admins = new Set<string>();
  const usage: { user: string; event: string; count: number }[] = [];
  const tables: Record<string, Map<string, Row>> = Object.fromEntries(
    Object.values(TABLES).map((name) => [name, new Map<string, Row>()]),
  );

  const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');
  function session(email: string) {
    const id = users.get(email)!.id;
    const exp = Math.floor(Date.now() / 1000) + 3600;
    const token = `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode({ sub: id, email, exp, role: 'authenticated' })}.assinatura`;
    return {
      access_token: token,
      token_type: 'bearer',
      expires_in: 3600,
      expires_at: exp,
      refresh_token: `renovar-${id}`,
      user: {
        id,
        email,
        aud: 'authenticated',
        app_metadata: {},
        user_metadata: {},
        created_at: new Date().toISOString(),
      },
    };
  }
  const userOf = (authorization = '') => {
    const part = authorization.split('.')[1];
    return part ? (JSON.parse(Buffer.from(part, 'base64url').toString()).sub as string) : '';
  };

  type Reply = [number, unknown];
  function handle(method: string, url: URL, body: Record<string, unknown> | Row[], user: string): Reply {
    const path = url.pathname;
    const data = body as Record<string, string>;
    if (path === '/auth/v1/signup') {
      if (data.password === 'senha-fraca')
        return [
          422,
          {
            code: 422,
            error_code: 'weak_password',
            msg: 'Password should contain at least one character of each: abcdefghijklmnopqrstuvwxyz, ABCDEFGHIJKLMNOPQRSTUVWXYZ, 0123456789.',
            weak_password: { reasons: ['characters'] },
          },
        ];
      users.set(data.email!, { id: randomUUID(), password: data.password! });
      if (mode === 'session') return [200, session(data.email!)];
      // Sem sessão: a resposta é só o usuário.
      return [
        200,
        {
          id: users.get(data.email!)!.id,
          aud: 'authenticated',
          email: data.email,
          app_metadata: {},
          user_metadata: {},
          created_at: new Date().toISOString(),
        },
      ];
    }
    if (path === '/auth/v1/token') {
      if (users.get(data.email!)?.password !== data.password)
        return [400, { code: 400, error_code: 'invalid_credentials', msg: 'Invalid login credentials' }];
      if (mode === 'confirm')
        return [400, { code: 400, error_code: 'email_not_confirmed', msg: 'Email not confirmed' }];
      return [200, session(data.email!)];
    }
    if (path === '/auth/v1/logout') return [204, null];
    if (path === '/auth/v1/recover')
      return data.email === 'sem-envio@teste.com'
        ? [500, { code: 500, error_code: 'unexpected_failure', msg: 'Error sending recovery email' }]
        : [200, {}];
    if (path === '/auth/v1/settings') return [200, { external: { email: true, google } }];
    if (path === '/auth/v1/resend') {
      resent.push(data.email!);
      return [200, {}];
    }
    if (path === '/auth/v1/user') {
      const found = [...users].find(([, u]) => u.id === user);
      if (!found) return [401, { code: 401, msg: 'sem sessão' }];
      if (method === 'PUT') found[1].password = data.password!;
      return [200, session(found[0]).user];
    }

    const rpc = path.replace('/rest/v1/rpc/', '');
    if (rpc === 'my_households')
      return [200, [...houses.values()].filter((h) => h.members.some((m) => m.userId === user))];
    if (rpc === 'create_household') {
      const id = randomUUID();
      houses.set(id, {
        id,
        name: data.p_name!,
        members: [{ userId: user, name: data.p_display_name!, role: 'owner', canManage: true }],
      });
      return [200, id];
    }
    if (rpc === 'create_invite') {
      invites.set('ABCDEF1234', data.p_household!);
      return [200, 'ABCDEF1234'];
    }
    if (rpc === 'join_household') {
      const id = invites.get(data.p_code!);
      if (!id) return [400, { code: 'P0001', message: 'convite_invalido' }];
      houses.get(id)!.members.push({
        userId: user,
        name: data.p_display_name!,
        role: 'member',
        canManage: false,
        invitedBy: houses.get(id)!.members[0]!.userId,
      });
      return [200, id];
    }
    if (rpc === 'set_member_permission') {
      const member = houses.get(data.p_household!)!.members.find((m) => m.userId === data.p_user);
      member!.canManage = Boolean((body as { p_allowed: boolean }).p_allowed);
      return [204, null];
    }
    if (rpc === 'remove_member') {
      const house = houses.get(data.p_household!)!;
      house.members = house.members.filter((m) => m.userId !== data.p_user);
      invites.clear();
      return [204, null];
    }
    if (rpc === 'leave_household') {
      const house = houses.get(data.p_household!)!;
      house.members = house.members.filter((m) => m.userId !== user);
      return [204, null];
    }

    if (rpc === 'log_usage') {
      for (const e of (body as unknown as { p_events: { event: string; count: number }[] }).p_events)
        usage.push({ user, event: e.event, count: e.count });
      return [204, null];
    }
    if (rpc === 'is_admin') return [200, admins.has(user)];
    if (rpc === 'admin_metrics') {
      if (!admins.has(user)) return [400, { code: 'P0001', message: 'sem_permissao' }];
      const events = [...new Set(usage.map((u) => u.event))];
      return [
        200,
        {
          accounts: users.size,
          newAccounts: users.size,
          houses: houses.size,
          sharedHouses: 0,
          active: new Set(usage.map((u) => u.user)).size,
          tools: events.map((event) => {
            const own = usage.filter((u) => u.event === event);
            return {
              event,
              times: own.reduce((sum, u) => sum + u.count, 0),
              people: new Set(own.map((u) => u.user)).size,
            };
          }),
          steps: { house: houses.size, item: 1, purchase: 0 },
        },
      ];
    }
    if (rpc === 'delete_my_account') {
      for (const house of houses.values()) house.members = house.members.filter((m) => m.userId !== user);
      for (const [email, u] of users) if (u.id === user) users.delete(email);
      return [204, null];
    }

    const table = tables[path.replace('/rest/v1/', '')];
    if (table && method === 'POST') {
      for (const row of body as Row[]) {
        const old = table.get(row.id);
        if (!old || Date.parse(row.changed_at) >= Date.parse(old.changed_at)) table.set(row.id, row);
      }
      return [201, null];
    }
    if (table && method === 'GET') {
      const house = url.searchParams.get('household_id')?.replace('eq.', '');
      const offset = Number(url.searchParams.get('offset') ?? 0);
      const limit = Number(url.searchParams.get('limit') ?? 1000);
      return [200, [...table.values()].filter((r) => r.household_id === house).slice(offset, offset + limit)];
    }
    return [404, { message: `rota desconhecida: ${method} ${path}` }];
  }

  return {
    resent,
    /** O Google confirma (ou a pessoa cancela) e o Supabase manda o navegador de volta ao app. */
    async answerGoogle(context: BrowserContext, email: string | null) {
      await context.route(`${HOST}/auth/v1/authorize**`, (route) => {
        const back = new URL(route.request().url()).searchParams.get('redirect_to')!;
        if (!email) {
          const denied = 'error=access_denied&error_description=The+user+denied+access';
          return route.fulfill({ status: 302, headers: { location: `${back}?${denied}#${denied}` } });
        }
        if (!users.has(email)) users.set(email, { id: randomUUID(), password: '' });
        const made = session(email);
        const hash = new URLSearchParams({
          access_token: made.access_token,
          refresh_token: made.refresh_token,
          expires_in: '3600',
          expires_at: String(made.expires_at),
          token_type: 'bearer',
        });
        return route.fulfill({ status: 302, headers: { location: `${back}#${hash}` } });
      });
    },
    password: (email: string) => users.get(email)?.password,
    /** O endereço que o e-mail de recuperação levaria a pessoa a abrir. */
    recoveryLink(email: string) {
      const made = session(email);
      const hash = new URLSearchParams({
        access_token: made.access_token,
        refresh_token: made.refresh_token,
        expires_in: String(made.expires_in),
        expires_at: String(made.expires_at),
        token_type: made.token_type,
        type: 'recovery',
      });
      return `/casa/nova-senha#${hash}`;
    },
    makeAdmin: (email: string) => admins.add(users.get(email)!.id),
    hasUser: (email: string) => users.has(email),
    usage: () => usage.map((u) => u.event),
    names: () => [...tables.items!.values()].map((r) => r.name),
    rows: (table: string) => [...tables[table]!.values()],
    /** Liga um navegador ao servidor falso. offline() devolve true para simular queda de conexão. */
    /** `firstUse`: deixa o passo a passo aparecer, como no aparelho de quem acabou de chegar. */
    async connect(context: BrowserContext, offline: () => boolean = () => false, firstUse = false) {
      if (!firstUse) await context.addInitScript(() => localStorage.setItem('feira.tutorial', 'visto'));
      // Tempo real: a conexão abre e fica muda; os testes sincronizam por outros caminhos.
      await context.routeWebSocket(/fake\.supabase\.co/, () => {});
      await context.route(`${HOST}/**`, async (route) => {
        const request = route.request();
        const headers = {
          'access-control-allow-origin': '*',
          'access-control-allow-headers': '*',
          'access-control-allow-methods': '*',
        };
        if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
        if (offline()) return route.abort('internetdisconnected');
        const [status, reply] = handle(
          request.method(),
          new URL(request.url()),
          request.postData() ? request.postDataJSON() : {},
          userOf(request.headers().authorization),
        );
        await route.fulfill({
          status,
          headers,
          contentType: 'application/json',
          body: reply === null ? '' : JSON.stringify(reply),
        });
      });
    },
  };
}
