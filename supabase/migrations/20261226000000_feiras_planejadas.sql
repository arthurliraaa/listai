-- Feiras planejadas. A feira guarda só o que se quer fazer (receitas e itens avulsos); o que falta
-- comprar é calculado no aparelho. Sem chaves estrangeiras entre as tabelas sincronizadas, como nas outras.

create table public.plans (
  id uuid primary key,
  household_id uuid not null references public.households (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 40),
  planned_on date,
  limit_cents integer check (limit_cents between 1 and 100000000),
  -- Vazio = aberta. Os dois campos seguintes são guardados ao concluir, para comparar depois.
  done_on date,
  purchase_id uuid,
  forecast_cents integer check (forecast_cents between 0 and 100000000),
  changed_at timestamptz not null,
  deleted_at timestamptz,
  updated_by uuid
);
create index plans_household on public.plans (household_id, id);

create table public.plan_entries (
  id uuid primary key,
  household_id uuid not null references public.households (id) on delete cascade,
  plan_id uuid not null,
  kind text not null check (kind in ('recipe', 'item')),
  recipe_id uuid,
  -- Quantas vezes a receita entra: meia, 1, dobro, triplo.
  times numeric(5, 2) check (times > 0 and times <= 100),
  name text check (char_length(btrim(name)) between 1 and 60),
  quantity numeric(10, 3) check (quantity > 0),
  unit text check (char_length(unit) <= 20),
  changed_at timestamptz not null,
  deleted_at timestamptz,
  updated_by uuid,
  check ((quantity is null) = (unit is null)),
  check (case when kind = 'recipe' then recipe_id is not null and times is not null else name is not null end)
);
create index plan_entries_household on public.plan_entries (household_id, id);

create trigger plans_sync_guard before insert or update on public.plans
  for each row execute function public.sync_guard();
create trigger plan_entries_sync_guard before insert or update on public.plan_entries
  for each row execute function public.sync_guard();

alter table public.plans enable row level security;
alter table public.plan_entries enable row level security;

revoke all on public.plans, public.plan_entries from anon, authenticated;
-- Sem "delete": exclusões são marcadas em deleted_at.
grant select, insert, update on public.plans, public.plan_entries to authenticated;

create policy plans_read on public.plans for select to authenticated using (public.is_member(household_id));
create policy plans_add on public.plans for insert to authenticated with check (public.is_member(household_id));
create policy plans_change on public.plans for update to authenticated
  using (public.is_member(household_id)) with check (public.is_member(household_id));

create policy plan_entries_read on public.plan_entries for select to authenticated using (public.is_member(household_id));
create policy plan_entries_add on public.plan_entries for insert to authenticated with check (public.is_member(household_id));
create policy plan_entries_change on public.plan_entries for update to authenticated
  using (public.is_member(household_id)) with check (public.is_member(household_id));

alter publication supabase_realtime add table public.plans, public.plan_entries;
