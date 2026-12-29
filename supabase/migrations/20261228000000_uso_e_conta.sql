-- Quais ferramentas são mais usadas (só contagem, sem conteúdo), quem administra e exclusão da própria conta.

-- Quem administra o app. Ninguém entra aqui pelo app: ver supabase/tornar-admin.sql.
create table public.app_admins (
  user_id uuid primary key references auth.users (id) on delete cascade
);

-- Quantas vezes cada conta usou cada ferramenta em cada dia.
create table public.usage_daily (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null,
  event text not null check (event ~ '^[a-z0-9_]{1,40}$'),
  count integer not null check (count > 0),
  primary key (user_id, day, event)
);
create index usage_daily_day on public.usage_daily (day);

-- Sem políticas: o acesso é só pelas funções abaixo.
alter table public.app_admins enable row level security;
alter table public.usage_daily enable row level security;
revoke all on public.app_admins, public.usage_daily from anon, authenticated;

create function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.app_admins a where a.user_id = auth.uid())
$$;

-- p_events: [{"day": "2026-12-28", "event": "lista", "count": 3}, ...]
create function public.log_usage(p_events jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null then raise exception 'nao_autenticado'; end if;
  if jsonb_typeof(p_events) is distinct from 'array' or jsonb_array_length(p_events) > 500 then
    raise exception 'formato_invalido';
  end if;
  insert into public.usage_daily as u (user_id, day, event, count)
  select v_user, s.day, s.event, s.total from (
    select e.day, e.event, least(sum(least(e.count, 1000)), 1000)::integer as total,
           row_number() over (partition by e.day order by e.event) as position
    from jsonb_to_recordset(p_events) as e(day date, event text, count integer)
    where e.event ~ '^[a-z0-9_]{1,40}$' and e.count > 0
      and e.day between current_date - 31 and current_date + 1
    group by e.day, e.event
  ) s
  -- No máximo 60 nomes por conta e por dia, para ninguém encher a tabela.
  where exists (select 1 from public.usage_daily x where x.user_id = v_user and x.day = s.day and x.event = s.event)
     or s.position + (select count(*) from public.usage_daily x where x.user_id = v_user and x.day = s.day) <= 60
  on conflict (user_id, day, event) do update set count = least(u.count + excluded.count, 100000);
  delete from public.usage_daily where user_id = v_user and day < current_date - 180;
end $$;

-- Só totais: nada de nome, e-mail ou conteúdo de casa.
create function public.admin_metrics(p_days integer) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_from date := current_date - least(greatest(coalesce(p_days, 30), 1), 180) + 1;
begin
  if not public.is_admin() then raise exception 'sem_permissao'; end if;
  return jsonb_build_object(
    'accounts', (select count(*) from auth.users),
    'newAccounts', (select count(*) from auth.users where created_at >= v_from),
    'houses', (select count(*) from public.households),
    'sharedHouses', (select count(*) from (
      select 1 from public.household_members group by household_id having count(*) > 1) s),
    'active', (select count(distinct user_id) from public.usage_daily where day >= v_from),
    'tools', (select coalesce(jsonb_agg(jsonb_build_object('event', t.event, 'times', t.times, 'people', t.people)
                order by t.times desc, t.event), '[]'::jsonb)
              from (select event, sum(count) as times, count(distinct user_id) as people
                    from public.usage_daily where day >= v_from group by event) t),
    'steps', jsonb_build_object(
      'house', (select count(distinct user_id) from public.household_members),
      'item', (select count(distinct m.user_id) from public.household_members m
               where exists (select 1 from public.items i where i.household_id = m.household_id)),
      'purchase', (select count(distinct m.user_id) from public.household_members m
                   where exists (select 1 from public.prices p where p.household_id = m.household_id and p.kind = 'bought')
                      or exists (select 1 from public.usage_daily u join public.household_members o on o.user_id = u.user_id
                                 where o.household_id = m.household_id and u.event = 'finalizou')))
  );
end $$;

-- A própria pessoa apaga a conta. A casa em que ela estava só é apagada junto; a compartilhada fica com os outros.
create function public.delete_my_account() returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_household uuid;
begin
  if auth.uid() is null then raise exception 'nao_autenticado'; end if;
  for v_household in select household_id from public.household_members where user_id = auth.uid() loop
    perform public.leave_household(v_household);
  end loop;
  delete from auth.users where id = auth.uid();
end $$;

revoke all on function public.is_admin(), public.log_usage(jsonb), public.admin_metrics(integer),
  public.delete_my_account() from public, anon, authenticated;
grant execute on function public.is_admin(), public.log_usage(jsonb), public.admin_metrics(integer),
  public.delete_my_account() to authenticated;
