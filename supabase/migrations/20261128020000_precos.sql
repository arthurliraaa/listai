-- Fase 2: mercados, produtos (com código de barras) e preços. O carrinho e as feiras são preços
-- com kind 'cart' e 'bought'. Sem chaves estrangeiras entre as tabelas sincronizadas: cada registro
-- chega na ordem que a conexão permitir.

create table public.markets (
  id uuid primary key,
  household_id uuid not null references public.households (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 40),
  kind text not null check (kind in ('loja', 'online')),
  changed_at timestamptz not null,
  deleted_at timestamptz,
  updated_by uuid
);
create index markets_household on public.markets (household_id, id);

create table public.products (
  id uuid primary key,
  household_id uuid not null references public.households (id) on delete cascade,
  barcode text check (barcode ~ '^[0-9]{8,14}$'),
  name text not null check (char_length(btrim(name)) between 1 and 80),
  item_name text not null check (char_length(btrim(item_name)) between 1 and 60),
  brand text check (char_length(brand) <= 40),
  sector text not null check (sector ~ '^[a-z]{2,20}$'),
  size numeric(10, 3) check (size > 0),
  size_unit text check (size_unit in ('g', 'kg', 'ml', 'L')),
  changed_at timestamptz not null,
  deleted_at timestamptz,
  updated_by uuid,
  check ((size is null) = (size_unit is null))
);
create index products_household on public.products (household_id, id);

create table public.prices (
  id uuid primary key,
  household_id uuid not null references public.households (id) on delete cascade,
  item_id uuid,
  item_name text not null check (char_length(btrim(item_name)) between 1 and 60),
  product_id uuid,
  market_id uuid not null,
  cents integer not null check (cents between 1 and 100000000),
  unit text not null check (unit in ('un', 'kg')),
  quantity numeric(10, 3) not null check (quantity > 0),
  kind text not null check (kind in ('seen', 'cart', 'bought')),
  happened_on date not null,
  expires_on date,
  purchase_id uuid,
  changed_at timestamptz not null,
  deleted_at timestamptz,
  updated_by uuid
);
create index prices_household on public.prices (household_id, id);

create trigger markets_sync_guard before insert or update on public.markets
  for each row execute function public.sync_guard();
create trigger products_sync_guard before insert or update on public.products
  for each row execute function public.sync_guard();
create trigger prices_sync_guard before insert or update on public.prices
  for each row execute function public.sync_guard();

alter table public.markets enable row level security;
alter table public.products enable row level security;
alter table public.prices enable row level security;

revoke all on public.markets, public.products, public.prices from anon, authenticated;
-- Sem "delete": exclusões são marcadas em deleted_at.
grant select, insert, update on public.markets, public.products, public.prices to authenticated;

create policy markets_read on public.markets for select to authenticated using (public.is_member(household_id));
create policy markets_add on public.markets for insert to authenticated with check (public.is_member(household_id));
create policy markets_change on public.markets for update to authenticated
  using (public.is_member(household_id)) with check (public.is_member(household_id));

create policy products_read on public.products for select to authenticated using (public.is_member(household_id));
create policy products_add on public.products for insert to authenticated with check (public.is_member(household_id));
create policy products_change on public.products for update to authenticated
  using (public.is_member(household_id)) with check (public.is_member(household_id));

create policy prices_read on public.prices for select to authenticated using (public.is_member(household_id));
create policy prices_add on public.prices for insert to authenticated with check (public.is_member(household_id));
create policy prices_change on public.prices for update to authenticated
  using (public.is_member(household_id)) with check (public.is_member(household_id));

alter publication supabase_realtime add table public.markets, public.products, public.prices;
