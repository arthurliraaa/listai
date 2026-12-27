-- Quem convida e remove: quem criou a casa e quem recebeu essa permissão.
-- A permissão é dada por quem criou a casa ou por quem convidou a pessoa.
alter table public.household_members
  add column can_manage boolean not null default false,
  add column invited_by uuid references auth.users (id) on delete set null;

create function public.can_manage(p_household uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.household_members m
                 where m.household_id = p_household and m.user_id = auth.uid()
                   and (m.role = 'owner' or m.can_manage))
$$;

-- Convites já criados por quem não é dono deixam de valer.
delete from public.invites i where not exists (
  select 1 from public.household_members m
  where m.household_id = i.household_id and m.user_id = i.created_by and m.role = 'owner');

create or replace function public.my_households() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', h.id,
    'name', h.name,
    'members', (select jsonb_agg(jsonb_build_object('userId', m.user_id, 'name', m.display_name, 'role', m.role,
                  'canManage', m.role = 'owner' or m.can_manage, 'invitedBy', m.invited_by) order by m.joined_at, m.user_id)
                from public.household_members m where m.household_id = h.id)
  ) order by mine.joined_at desc), '[]'::jsonb)
  from public.household_members mine
  join public.households h on h.id = mine.household_id
  where mine.user_id = auth.uid()
$$;

create or replace function public.create_invite(p_household uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_code text;
begin
  if not public.can_manage(p_household) then raise exception 'sem_permissao'; end if;
  delete from public.invites where household_id = p_household and expires_at < now();
  if (select count(*) from public.invites where household_id = p_household) >= 20 then
    delete from public.invites where code = (select code from public.invites where household_id = p_household order by expires_at limit 1);
  end if;
  v_code := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10));
  insert into public.invites (code, household_id, created_by) values (v_code, p_household, auth.uid());
  return v_code;
end $$;

create or replace function public.join_household(p_code text, p_display_name text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_household uuid;
  v_inviter uuid;
begin
  if auth.uid() is null then raise exception 'nao_autenticado'; end if;
  select household_id, created_by into v_household, v_inviter from public.invites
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
  insert into public.household_members (household_id, user_id, display_name, invited_by)
  values (v_household, auth.uid(), btrim(p_display_name), v_inviter)
  on conflict (household_id, user_id) do update set display_name = excluded.display_name, joined_at = now();
  return v_household;
end $$;

-- Remover alguém derruba todos os convites, para a pessoa não voltar com um link antigo.
create function public.remove_member(p_household uuid, p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from public.households where id = p_household for update;
  if not public.can_manage(p_household) or p_user = auth.uid() then raise exception 'sem_permissao'; end if;
  delete from public.household_members where household_id = p_household and user_id = p_user and role <> 'owner';
  if not found then raise exception 'sem_permissao'; end if;
  delete from public.invites where household_id = p_household;
end $$;

create function public.set_member_permission(p_household uuid, p_user uuid, p_allowed boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from public.households where id = p_household for update;
  if not public.can_manage(p_household) or p_user = auth.uid() then raise exception 'sem_permissao'; end if;
  update public.household_members set can_manage = p_allowed
  where household_id = p_household and user_id = p_user and role <> 'owner'
    and (invited_by = auth.uid() or exists (select 1 from public.household_members o
         where o.household_id = p_household and o.user_id = auth.uid() and o.role = 'owner'));
  if not found then raise exception 'sem_permissao'; end if;
  if not p_allowed then
    delete from public.invites where household_id = p_household and created_by = p_user;
  end if;
end $$;

revoke all on function public.can_manage(uuid), public.remove_member(uuid, uuid),
  public.set_member_permission(uuid, uuid, boolean) from public, anon, authenticated;
grant execute on function public.can_manage(uuid), public.remove_member(uuid, uuid),
  public.set_member_permission(uuid, uuid, boolean) to authenticated;
