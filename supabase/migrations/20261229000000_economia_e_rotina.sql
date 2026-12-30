-- Limite do mês, cardápio, valor do desperdício, quantidade mínima, ordem dos setores e quem fez o quê.
-- Só acrescenta: a versão publicada do app continua funcionando com o banco já atualizado.

alter table public.items
  add column min_quantity numeric(10, 3) check (min_quantity > 0),
  add column min_unit text check (char_length(min_unit) <= 20),
  -- Nome de quem pôs na lista e de quem pegou. Só enquanto o item está na lista.
  add column added_by text check (char_length(added_by) <= 60),
  add column picked_by text check (char_length(picked_by) <= 60),
  add constraint items_min_unit check ((min_quantity is null) = (min_unit is null));

-- Valor estimado do que estragou. Vazio = sem preço conhecido.
alter table public.stock_events
  add column cents integer check (cents between 0 and 100000000);

-- Setores na ordem em que aparecem neste mercado. Vazio = ordem comum.
alter table public.markets
  add column sector_order text[] check (cardinality(sector_order) <= 40);

create table public.meals (
  id uuid primary key,
  household_id uuid not null references public.households (id) on delete cascade,
  day date not null,
  recipe_id uuid not null,
  changed_at timestamptz not null,
  deleted_at timestamptz,
  updated_by uuid
);
create index meals_household on public.meals (household_id, id);

create table public.budgets (
  id uuid primary key,
  household_id uuid not null references public.households (id) on delete cascade,
  limit_cents integer check (limit_cents between 1 and 100000000),
  changed_at timestamptz not null,
  deleted_at timestamptz,
  updated_by uuid
);
create index budgets_household on public.budgets (household_id, id);

create trigger meals_sync_guard before insert or update on public.meals
  for each row execute function public.sync_guard();
create trigger budgets_sync_guard before insert or update on public.budgets
  for each row execute function public.sync_guard();

alter table public.meals enable row level security;
alter table public.budgets enable row level security;

revoke all on public.meals, public.budgets from anon, authenticated;
-- Sem "delete": exclusões são marcadas em deleted_at.
grant select, insert, update on public.meals, public.budgets to authenticated;

create policy meals_read on public.meals for select to authenticated using (public.is_member(household_id));
create policy meals_add on public.meals for insert to authenticated with check (public.is_member(household_id));
create policy meals_change on public.meals for update to authenticated
  using (public.is_member(household_id)) with check (public.is_member(household_id));

create policy budgets_read on public.budgets for select to authenticated using (public.is_member(household_id));
create policy budgets_add on public.budgets for insert to authenticated with check (public.is_member(household_id));
create policy budgets_change on public.budgets for update to authenticated
  using (public.is_member(household_id)) with check (public.is_member(household_id));

alter publication supabase_realtime add table public.meals, public.budgets;
