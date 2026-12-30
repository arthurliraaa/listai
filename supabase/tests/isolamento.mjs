// Teste de isolamento num projeto Supabase REAL: uma pessoa não pode ver nem alterar os dados da casa de outra.
// Uso:  npm run test:isolamento            (pede o e-mail e a senha de duas contas)
//       npm run test:isolamento -- --so-anonimo   (só confere o que um visitante sem login consegue; não pede senha)
// As senhas são digitadas no terminal, sem aparecer, e não são gravadas. Usa só a chave pública do .env.local.
import { createClient } from '@supabase/supabase-js';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import readline from 'node:readline';

const env = Object.fromEntries(
  readFileSync(new URL('../../.env.local', import.meta.url), 'utf8')
    .split('\n')
    .filter((l) => l && !l.startsWith('#') && l.includes('='))
    .map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1).trim()]),
);
const URL_ = env.VITE_SUPABASE_URL;
const KEY = env.VITE_SUPABASE_ANON_KEY;
if (!URL_ || !KEY) throw new Error('Preencha VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY em .env.local.');
if (
  /sb_secret_|service_role/.test(KEY) ||
  (KEY.startsWith('eyJ') &&
    /"role":"service_role"/.test(Buffer.from(KEY.split('.')[1] ?? '', 'base64url').toString()))
)
  throw new Error('Essa é uma chave SECRETA. Use apenas a chave pública.');

const client = () => createClient(URL_, KEY, { auth: { persistSession: false, autoRefreshToken: false } });
const TABLES = [
  'households',
  'household_members',
  'invites',
  'items',
  'stock_events',
  'markets',
  'products',
  'prices',
  'recipes',
  'plans',
  'plan_entries',
  'meals',
  'budgets',
];
let passed = 0;
let failed = 0;
const check = (ok, label, detail = '') => {
  if (ok) passed++;
  else failed++;
  console.log(`${ok ? '✓' : '✗'} ${label}${!ok && detail ? `  → ${detail}` : ''}`);
};
const section = (title) => console.log(`\n## ${title}`);
/** O servidor recusou (erro) ou não devolveu nada: nos dois casos nada vazou. */
const nothing = (r) => Boolean(r.error) || !r.data || (Array.isArray(r.data) && r.data.length === 0);
const refused = (r) => Boolean(r.error);

// Entrada de dados: senha sem aparecer na tela.
const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
  terminal: process.stdin.isTTY,
});
let muted = false;
const write = rl._writeToOutput?.bind(rl);
rl._writeToOutput = (s) => {
  if (!muted) return write ? write(s) : process.stdout.write(s);
  if (/[\r\n]/.test(s)) process.stdout.write('\n');
};
const ask = (question, secret = false) =>
  new Promise((resolve) => {
    muted = false;
    rl.question(question, (answer) => {
      muted = false;
      resolve(answer.trim());
    });
    muted = secret;
  });

async function anonymous() {
  section('Visitante sem login');
  const anon = client();
  for (const table of TABLES) {
    const r = await anon.from(table).select('*').limit(5);
    check(nothing(r), `não lê "${table}"`, `devolveu ${r.data?.length} linha(s)`);
  }
  for (const table of ['usage_daily', 'app_admins'])
    check(nothing(await anon.from(table).select('*').limit(5)), `não lê "${table}"`);
  check(refused(await anon.rpc('admin_metrics', { p_days: 30 })), 'não vê o painel de uso');
  check(refused(await anon.rpc('delete_my_account')), 'não chama a exclusão de conta');
  check(refused(await anon.rpc('my_households')), 'não chama my_households');
  check(refused(await anon.rpc('create_household', { p_name: 'x', p_display_name: 'y' })), 'não cria casa');
  check(
    refused(await anon.rpc('join_household', { p_code: 'AAAAAAAAAA', p_display_name: 'y' })),
    'não entra em casa',
  );
  const ins = await anon.from('items').insert({
    id: randomUUID(),
    household_id: randomUUID(),
    name: 'intruso',
    sector: 'mercearia',
    location: 'armario',
    status: 'tem',
    changed_at: new Date().toISOString(),
  });
  check(refused(ins), 'não grava item');
}

async function signIn(label, email, password) {
  const c = client();
  const { data, error } = await c.auth.signInWithPassword({ email, password });
  if (error) throw new Error(`Não consegui entrar com a conta ${label}: ${error.message}`);
  return { c, id: data.user.id };
}

async function people() {
  console.log('\nVou entrar com duas contas diferentes (A com a casa que já tem dados; B de teste).');
  const a = await signIn(
    'A',
    await ask('E-mail da conta A: '),
    await ask('Senha da conta A (não aparece): ', true),
  );
  const b = await signIn(
    'B',
    await ask('E-mail da conta B: '),
    await ask('Senha da conta B (não aparece): ', true),
  );
  rl.close();
  if (a.id === b.id) throw new Error('As contas A e B são a mesma pessoa. Use duas contas diferentes.');

  section('Preparação');
  const houseA = (await a.c.rpc('my_households')).data?.[0];
  check(Boolean(houseA), 'A tem uma casa');
  const itemsA = (await a.c.from('items').select('id,name').eq('household_id', houseA.id)).data ?? [];
  check(
    itemsA.length > 0,
    `A vê os próprios itens (${itemsA.length})`,
    'cadastre ao menos um item na casa A',
  );
  let houseB = (await b.c.rpc('my_households')).data?.[0];
  if (!houseB) {
    const made = await b.c.rpc('create_household', { p_name: 'Casa B (teste)', p_display_name: 'Teste B' });
    check(!made.error, 'B cria a própria casa', made.error?.message);
    houseB = (await b.c.rpc('my_households')).data?.[0];
  }
  check(houseB && houseB.id !== houseA.id, 'A e B estão em casas diferentes');
  if (!houseA || !houseB || houseA.id === houseB.id || !itemsA.length)
    throw new Error('Preparação incompleta: veja os ✗ acima.');
  const target = itemsA[0];

  section('B tenta LER a casa de A');
  for (const table of TABLES.filter((t) => !['households', 'household_members', 'invites'].includes(t))) {
    const r = await b.c.from(table).select('id').eq('household_id', houseA.id);
    check(nothing(r), `B não lê "${table}" da casa A`, `viu ${r.data?.length} linha(s)`);
  }
  const all = await b.c.from('items').select('household_id');
  check(
    !all.error && all.data.every((i) => i.household_id === houseB.id),
    'B, sem filtro, só vê itens da própria casa',
    'apareceu item de outra casa',
  );
  const houses = await b.c.from('households').select('id');
  check(!houses.error && houses.data.every((h) => h.id === houseB.id), 'B só vê a própria casa');
  const members = await b.c.from('household_members').select('household_id').eq('household_id', houseA.id);
  check(nothing(members), 'B não vê as pessoas da casa A');
  check(nothing(await b.c.from('invites').select('*')), 'B não lê convites');

  section('B não é admin');
  for (const table of ['usage_daily', 'app_admins'])
    check(nothing(await b.c.from(table).select('*').limit(5)), `B não lê "${table}"`);
  check((await b.c.rpc('is_admin')).data === false, 'B não consta como admin');
  check(refused(await b.c.rpc('admin_metrics', { p_days: 30 })), 'B não vê o painel de uso');
  check(refused(await b.c.from('app_admins').insert({ user_id: b.id })), 'B não se torna admin');

  section('B tenta ALTERAR a casa de A');
  const now = new Date().toISOString();
  const intrusion = await b.c.from('items').insert({
    id: randomUUID(),
    household_id: houseA.id,
    name: '__intruso__',
    sector: 'mercearia',
    location: 'armario',
    status: 'tem',
    changed_at: now,
  });
  check(refused(intrusion), 'B não grava item na casa A', 'GRAVOU: apague o item "__intruso__" na casa A');
  const change = await b.c
    .from('items')
    .update({ name: target.name, changed_at: now })
    .eq('id', target.id)
    .select();
  check(nothing(change), 'B não altera item de A', 'ALTEROU');
  const steal = await b.c.from('items').upsert(
    {
      id: target.id,
      household_id: houseB.id,
      name: '__roubado__',
      sector: 'mercearia',
      location: 'armario',
      status: 'tem',
      changed_at: new Date(Date.now() + 1000).toISOString(),
    },
    { onConflict: 'id' },
  );
  check(
    refused(steal) ||
      nothing(await b.c.from('items').select('id').eq('id', target.id).eq('household_id', houseB.id)),
    'B não toma o item de A reaproveitando o id',
  );
  check(
    refused(await b.c.rpc('create_invite', { p_household: houseA.id })),
    'B não cria convite para a casa A',
  );
  check(
    refused(await b.c.rpc('join_household', { p_code: 'AAAAAAAAAA', p_display_name: 'x' })),
    'B não entra com código inventado',
  );
  await b.c.rpc('leave_household', { p_household: houseA.id });
  const still = (await a.c.rpc('my_households')).data?.[0];
  check(
    still?.id === houseA.id && still.members.length === houseA.members.length,
    'B sair "da casa A" não muda nada para A',
  );

  section('A não vê a casa de B');
  const secret = randomUUID();
  const own = await b.c.from('items').insert({
    id: secret,
    household_id: houseB.id,
    name: 'Item só da casa B',
    sector: 'mercearia',
    location: 'armario',
    status: 'tem',
    changed_at: new Date().toISOString(),
  });
  check(!own.error, 'B grava na própria casa', own.error?.message);
  check(nothing(await a.c.from('items').select('id').eq('id', secret)), 'A não vê o item da casa B');
  await b.c
    .from('items')
    .update({ deleted_at: new Date().toISOString(), changed_at: new Date(Date.now() + 1000).toISOString() })
    .eq('id', secret);

  section('Casa A intacta');
  const after = (await a.c.from('items').select('id,name').eq('household_id', houseA.id)).data ?? [];
  check(
    after.length === itemsA.length &&
      after.every((i) => i.name !== '__intruso__' && i.name !== '__roubado__'),
    'A continua com os mesmos itens',
  );
}

try {
  await anonymous();
  if (!process.argv.includes('--so-anonimo')) await people();
  else rl.close();
} catch (error) {
  rl.close();
  console.error(`\nInterrompido: ${error.message}`);
  failed++;
}
console.log(`\n${passed} passaram, ${failed} falharam`);
process.exit(failed ? 1 : 0);
