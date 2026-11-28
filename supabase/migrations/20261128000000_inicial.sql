-- Feira da Casa: estrutura inicial (casa compartilhada, despensa/lista e registro de uso).
-- Rode no SQL Editor do Supabase (passo a passo em docs/supabase.md).
-- Regra central: cada pessoa só enxerga os dados da casa da qual participa (Row Level Security).

create table public.households (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 60),
  created_at timestamptz not null default now()
);

create table public.household_members (
  household_id uuid not null references public.households (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  display_name text not null check (char_length(btrim(display_name)) between 1 and 40),
  role text not null default 'member' check (role in ('owner', 'member')),
  joined_at timestamptz not null default now(),
  primary key (household_id, user_id)
);
create index household_members_user on public.household_members (user_id);

create table public.invites (
  code text primary key,
  household_id uuid not null references public.households (id) on delete cascade,
  created_by uuid references auth.users (id) on delete set null,
  expires_at timestamptz not null default now() + interval '7 days'
);

create table public.items (
  id uuid primary key,
  household_id uuid not null references public.households (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 60),
  sector text not null check (sector ~ '^[a-z]{2,20}$'),
  location text not null check (location ~ '^[a-z]{2,20}$'),
  status text not null check (status in ('tem', 'acabando', 'falta')),
  quantity numeric(10, 3) check (quantity >= 0),
  unit text check (char_length(unit) <= 10),
  expires_on date,
  brand text check (char_length(brand) <= 40),
  on_list boolean not null default false,
  checked boolean not null default false,
  changed_at timestamptz not null,
  deleted_at timestamptz,
  updated_by uuid
);
create index items_household on public.items (household_id, id);

create table public.stock_events (
  id uuid primary key,
  household_id uuid not null references public.households (id) on delete cascade,
  item_id uuid not null,
  item_name text not null check (char_length(item_name) between 1 and 60),
  kind text not null check (kind in ('used', 'wasted')),
  happened_on date not null,
  changed_at timestamptz not null,
  deleted_at timestamptz,
  updated_by uuid
);
create index stock_events_household on public.stock_events (household_id, id);

-- Sincronização: vale a mudança mais recente. Uma versão antiga que chega atrasada é ignorada.
create function public.sync_guard() returns trigger
language plpgsql set search_path = '' as $$
begin
  -- Relógio adiantado em um celular não pode "vencer para sempre".
  if new.changed_at > now() + interval '5 minutes' then
    new.changed_at := now();
  end if;
  if tg_op = 'UPDATE' then
    if new.household_id <> old.household_id then
      raise exception 'um registro não muda de casa';
    end if;
    if new.changed_at < old.changed_at then
      return null;
    end if;
  end if;
  new.updated_by := auth.uid();
  return new;
end $$;

create trigger items_sync_guard before insert or update on public.items
  for each row execute function public.sync_guard();
create trigger stock_events_sync_guard before insert or update on public.stock_events
  for each row execute function public.sync_guard();

-- "security definer" evita que a regra de household_members consulte a si mesma.
create function public.is_member(p_household uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.household_members m
                 where m.household_id = p_household and m.user_id = auth.uid())
$$;

alter table public.households enable row level security;
alter table public.household_members enable row level security;
alter table public.invites enable row level security;
alter table public.items enable row level security;
alter table public.stock_events enable row level security;

revoke all on public.households, public.household_members, public.invites, public.items, public.stock_events from anon, authenticated;
grant select on public.households, public.household_members to authenticated;
-- Sem "delete": exclusões são marcadas em deleted_at, para chegarem aos outros aparelhos.
grant select, insert, update on public.items, public.stock_events to authenticated;

create policy households_read on public.households for select to authenticated using (public.is_member(id));
create policy members_read on public.household_members for select to authenticated using (public.is_member(household_id));
-- invites não tem política: só as funções abaixo leem e escrevem.

create policy items_read on public.items for select to authenticated using (public.is_member(household_id));
create policy items_add on public.items for insert to authenticated with check (public.is_member(household_id));
create policy items_change on public.items for update to authenticated
  using (public.is_member(household_id)) with check (public.is_member(household_id));

create policy events_read on public.stock_events for select to authenticated using (public.is_member(household_id));
create policy events_add on public.stock_events for insert to authenticated with check (public.is_member(household_id));
create policy events_change on public.stock_events for update to authenticated
  using (public.is_member(household_id)) with check (public.is_member(household_id));

-- Funções chamadas pelo app -------------------------------------------------------------------------

create function public.my_households() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', h.id,
    'name', h.name,
    'members', (select jsonb_agg(jsonb_build_object('userId', m.user_id, 'name', m.display_name, 'role', m.role) order by m.joined_at, m.user_id)
                from public.household_members m where m.household_id = h.id)
  ) order by mine.joined_at desc), '[]'::jsonb)
  from public.household_members mine
  join public.households h on h.id = mine.household_id
  where mine.user_id = auth.uid()
$$;

create function public.create_household(p_name text, p_display_name text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid;
begin
  if auth.uid() is null then raise exception 'nao_autenticado'; end if;
  if (select count(*) from public.household_members where user_id = auth.uid()) >= 5 then
    raise exception 'limite_de_casas';
  end if;
  insert into public.households (name) values (btrim(p_name)) returning id into v_id;
  insert into public.household_members (household_id, user_id, display_name, role)
  values (v_id, auth.uid(), btrim(p_display_name), 'owner');
  return v_id;
end $$;

create function public.create_invite(p_household uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_code text;
begin
  if not public.is_member(p_household) then raise exception 'sem_permissao'; end if;
  delete from public.invites where household_id = p_household and expires_at < now();
  if (select count(*) from public.invites where household_id = p_household) >= 20 then
    delete from public.invites where code = (select code from public.invites where household_id = p_household order by expires_at limit 1);
  end if;
  v_code := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10));
  insert into public.invites (code, household_id, created_by) values (v_code, p_household, auth.uid());
  return v_code;
end $$;

create function public.join_household(p_code text, p_display_name text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_household uuid;
begin
  if auth.uid() is null then raise exception 'nao_autenticado'; end if;
  select household_id into v_household from public.invites
  where code = upper(btrim(p_code)) and expires_at > now();
  if v_household is null then raise exception 'convite_invalido'; end if;
  -- Trava a casa para duas entradas ao mesmo tempo não passarem do limite.
  perform 1 from public.households where id = v_household for update;
  if not public.is_member(v_household) then
    if (select count(*) from public.household_members where household_id = v_household) >= 20 then
      raise exception 'casa_cheia';
    end if;
    if (select count(*) from public.household_members where user_id = auth.uid()) >= 5 then
      raise exception 'limite_de_casas';
    end if;
  end if;
  insert into public.household_members (household_id, user_id, display_name)
  values (v_household, auth.uid(), btrim(p_display_name))
  on conflict (household_id, user_id) do update set display_name = excluded.display_name, joined_at = now();
  return v_household;
end $$;

create function public.leave_household(p_household uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from public.households where id = p_household for update;
  delete from public.household_members where household_id = p_household and user_id = auth.uid();
  if not found then return; end if;
  if not exists (select 1 from public.household_members where household_id = p_household) then
    delete from public.households where id = p_household;
  elsif not exists (select 1 from public.household_members where household_id = p_household and role = 'owner') then
    update public.household_members set role = 'owner'
    where household_id = p_household and user_id =
      (select user_id from public.household_members where household_id = p_household order by joined_at, user_id limit 1);
  end if;
end $$;

revoke all on function public.sync_guard(), public.is_member(uuid), public.my_households(), public.create_household(text, text),
  public.create_invite(uuid), public.join_household(text, text), public.leave_household(uuid) from public, anon, authenticated;
grant execute on function public.is_member(uuid), public.my_households(), public.create_household(text, text),
  public.create_invite(uuid), public.join_household(text, text), public.leave_household(uuid) to authenticated;

-- Aviso em tempo real quando alguém da casa muda algo (respeita as políticas acima).
alter publication supabase_realtime add table public.items, public.stock_events;
