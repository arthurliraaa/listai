-- Fase 3: receitas da casa e a anotação da lista ("para qual receita e quanto comprar").

alter table public.items
  add column list_note text check (char_length(list_note) <= 120);

create table public.recipes (
  id uuid primary key,
  household_id uuid not null references public.households (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 80),
  servings text check (char_length(servings) <= 40),
  -- Lista de {name, quantity, unit}. Vai inteira em cada mudança, como o restante da receita.
  ingredients jsonb not null check (
    case when jsonb_typeof(ingredients) = 'array'
      then jsonb_array_length(ingredients) <= 60 and octet_length(ingredients::text) <= 20000
      else false
    end
  ),
  steps text check (char_length(steps) <= 5000),
  changed_at timestamptz not null,
  deleted_at timestamptz,
  updated_by uuid
);
create index recipes_household on public.recipes (household_id, id);

create trigger recipes_sync_guard before insert or update on public.recipes
  for each row execute function public.sync_guard();

alter table public.recipes enable row level security;
revoke all on public.recipes from anon, authenticated;
-- Sem "delete": exclusões são marcadas em deleted_at.
grant select, insert, update on public.recipes to authenticated;

create policy recipes_read on public.recipes for select to authenticated using (public.is_member(household_id));
create policy recipes_add on public.recipes for insert to authenticated with check (public.is_member(household_id));
create policy recipes_change on public.recipes for update to authenticated
  using (public.is_member(household_id)) with check (public.is_member(household_id));

alter publication supabase_realtime add table public.recipes;
