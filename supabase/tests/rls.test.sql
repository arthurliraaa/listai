\set ON_ERROR_STOP 0

create schema t;
create table t.vars (k text primary key, v text);
create function t.ok(condition boolean, label text) returns void language plpgsql as $$
begin
  if coalesce(condition, false) then raise notice '✓ %', label; else raise notice '✗ %', label; end if;
end $$;
-- Passa se o comando der erro.
create function t.fails(command text, label text) returns void language plpgsql as $$
begin
  begin
    execute command;
  exception when others then
    raise notice '✓ %', label; return;
  end;
  raise notice '✗ % (não deu erro)', label;
end $$;
create function t.affected(command text) returns bigint language plpgsql as $$
declare n bigint;
begin
  execute command; get diagnostics n = row_count; return n;
end $$;
create function t.set(key text, value text) returns void language sql as
  $$ insert into t.vars values (key, value) on conflict (k) do update set v = excluded.v $$;
create function t.get(key text) returns text language sql as $$ select v from t.vars where k = key $$;
create function t.as(who text) returns void language sql as
  $$ select set_config('request.jwt.claim.sub', coalesce((select id::text from auth.users where email = who), ''), false) $$;
grant usage on schema t to anon, authenticated;
grant all on all tables in schema t to anon, authenticated;
grant execute on all functions in schema t to anon, authenticated;
grant select on auth.users to anon, authenticated;

insert into auth.users values
  ('00000000-0000-0000-0000-00000000000a', 'ana'),
  ('00000000-0000-0000-0000-00000000000b', 'bia'),
  ('00000000-0000-0000-0000-00000000000c', 'caio');

set role authenticated;

do $$ begin raise notice '## Casa e convite'; end $$;
select t.as('ana');
select t.set('casa', public.create_household('Casa da Ana', 'Ana')::text);
select t.ok((select count(*) = 1 from households), 'Ana vê a própria casa');
select t.ok(public.my_households()->0->'members'->0->>'role' = 'owner', 'quem cria é dona da casa');
insert into items (id, household_id, name, sector, location, status, changed_at)
  values ('10000000-0000-0000-0000-000000000001', t.get('casa')::uuid, 'Arroz', 'mercearia', 'armario', 'tem', now() - interval '1 hour');
select t.ok((select updated_by = auth.uid() from items), 'o banco anota quem mudou');

select t.as('bia');
select t.ok((select count(*) = 0 from households), 'quem é de fora não vê a casa');
select t.ok((select count(*) = 0 from household_members), 'quem é de fora não vê as pessoas');
select t.ok((select count(*) = 0 from items), 'quem é de fora não vê os itens');
select t.ok(public.my_households() = '[]'::jsonb, 'my_households vazio para quem não tem casa');
select t.fails($q$ insert into items (id, household_id, name, sector, location, status, changed_at)
  values (gen_random_uuid(), t.get('casa')::uuid, 'Intruso', 'mercearia', 'armario', 'tem', now()) $q$, 'quem é de fora não adiciona item');
select t.ok(t.affected($q$ update items set name = 'Invadido' $q$) = 0, 'quem é de fora não altera item');
select t.set('casa_bia', public.create_household('Casa da Bia', 'Bia')::text);
select t.fails($q$ insert into items (id, household_id, name, sector, location, status, changed_at)
  values ('10000000-0000-0000-0000-000000000001', t.get('casa_bia')::uuid, 'Roubo', 'mercearia', 'armario', 'tem', now())
  on conflict (id) do update set name = excluded.name, household_id = excluded.household_id, changed_at = excluded.changed_at $q$,
  'não toma o item de outra casa reaproveitando o id');
select t.fails($q$ select public.create_invite(t.get('casa')::uuid) $q$, 'quem é de fora não cria convite');
select t.fails($q$ select * from invites $q$, 'convites não podem ser lidos direto');
select t.fails($q$ insert into household_members values (t.get('casa')::uuid, auth.uid(), 'Bia', 'owner', now()) $q$, 'não dá para se incluir direto na casa');
select t.fails($q$ select public.join_household('NAOEXISTE1', 'Bia') $q$, 'convite inexistente é recusado');

select t.as('ana');
select t.ok((select name = 'Arroz' from items where id = '10000000-0000-0000-0000-000000000001'), 'o item da Ana continua intacto');
select t.set('convite', public.create_invite(t.get('casa')::uuid));
select t.ok(t.get('convite') ~ '^[0-9A-F]{10}$', 'convite tem 10 caracteres');

reset role;
insert into invites (code, household_id, expires_at) values ('VENCIDO001', t.get('casa')::uuid, now() - interval '1 minute');
set role authenticated;

select t.as('bia');
select t.fails($q$ select public.join_household('VENCIDO001', 'Bia') $q$, 'convite vencido é recusado');
select public.join_household(lower(t.get('convite')), 'Bia');
select t.ok((select count(*) = 1 from items where household_id = t.get('casa')::uuid), 'com convite, Bia vê os itens');
select t.ok((select count(*) = 2 from household_members where household_id = t.get('casa')::uuid), 'a casa agora tem 2 pessoas');

do $$ begin raise notice '## Sincronização'; end $$;
update items set status = 'acabando', changed_at = now() - interval '10 minutes' where id = '10000000-0000-0000-0000-000000000001';
select t.ok((select status = 'acabando' from items where id = '10000000-0000-0000-0000-000000000001'), 'mudança mais nova é aplicada');
select t.ok(t.affected($q$ update items set status = 'falta', changed_at = now() - interval '2 hours' where id = '10000000-0000-0000-0000-000000000001' $q$) = 0,
  'mudança antiga que chega atrasada é ignorada');
insert into items (id, household_id, name, sector, location, status, changed_at)
  values ('10000000-0000-0000-0000-000000000001', t.get('casa')::uuid, 'Arroz velho', 'mercearia', 'armario', 'falta', now() - interval '3 hours')
  on conflict (id) do update set name = excluded.name, status = excluded.status, changed_at = excluded.changed_at;
select t.ok((select name = 'Arroz' from items where id = '10000000-0000-0000-0000-000000000001'), 'envio atrasado (upsert) também é ignorado, sem erro');
update items set changed_at = now() + interval '1 year' where id = '10000000-0000-0000-0000-000000000001';
select t.ok((select changed_at <= now() from items where id = '10000000-0000-0000-0000-000000000001'), 'horário no futuro é corrigido');
select t.fails($q$ update items set household_id = t.get('casa_bia')::uuid, changed_at = now() where id = '10000000-0000-0000-0000-000000000001' $q$, 'item não muda de casa');
select t.fails($q$ delete from items $q$, 'não existe exclusão direta');
select t.fails($q$ update items set status = 'outro', changed_at = now() $q$, 'situação inválida é recusada');
insert into stock_events (id, household_id, item_id, item_name, kind, happened_on, changed_at)
  values (gen_random_uuid(), t.get('casa')::uuid, '10000000-0000-0000-0000-000000000001', 'Arroz', 'wasted', current_date, now());
select t.ok((select count(*) = 1 from stock_events), 'registro de desperdício é gravado');

select t.ok((select alert_days = 7 from items where id = '10000000-0000-0000-0000-000000000001'), 'alerta de validade começa em 7 dias');
update items set alert_days = null, changed_at = now() where id = '10000000-0000-0000-0000-000000000001';
select t.ok((select alert_days is null from items where id = '10000000-0000-0000-0000-000000000001'), 'o alerta pode ser desligado');
select t.fails($q$ update items set alert_days = 999, changed_at = now() $q$, 'alerta fora do limite é recusado');

do $$ begin raise notice '## Mercados, produtos e preços'; end $$;
insert into markets (id, household_id, name, kind, changed_at)
  values ('20000000-0000-0000-0000-000000000001', t.get('casa')::uuid, 'Mercado A', 'loja', now() - interval '1 hour');
insert into products (id, household_id, barcode, name, item_name, sector, size, size_unit, changed_at)
  values ('30000000-0000-0000-0000-000000000001', t.get('casa')::uuid, '7891000100103', 'Leite condensado', 'Leite condensado', 'mercearia', 395, 'g', now());
insert into prices (id, household_id, item_name, product_id, market_id, cents, unit, quantity, kind, happened_on, changed_at)
  values ('40000000-0000-0000-0000-000000000001', t.get('casa')::uuid, 'Leite condensado', '30000000-0000-0000-0000-000000000001',
          '20000000-0000-0000-0000-000000000001', 799, 'un', 2, 'cart', current_date, now() - interval '1 hour');
select t.ok((select count(*) = 1 from prices where updated_by = auth.uid()), 'mercado, produto e preço são gravados');
update prices set kind = 'bought', changed_at = now() where id = '40000000-0000-0000-0000-000000000001';
select t.ok(t.affected($q$ update prices set cents = 1, changed_at = now() - interval '2 hours' $q$) = 0, 'preço antigo que chega atrasado é ignorado');
select t.fails($q$ update prices set cents = 0, changed_at = now() $q$, 'preço zero é recusado');
select t.fails($q$ update prices set unit = 'saco', changed_at = now() $q$, 'medida inválida é recusada');
select t.fails($q$ update products set barcode = 'abc', changed_at = now() $q$, 'código de barras inválido é recusado');
select t.fails($q$ update products set size_unit = null, changed_at = now() $q$, 'tamanho sem medida é recusado');
select t.fails($q$ delete from prices $q$, 'não existe exclusão direta de preço');

do $$ begin raise notice '## Receitas'; end $$;
insert into recipes (id, household_id, name, ingredients, changed_at)
  values ('50000000-0000-0000-0000-000000000001', t.get('casa')::uuid, 'Pão caseiro',
          '[{"name":"Farinha de trigo","quantity":500,"unit":"g"}]', now() - interval '1 hour');
select t.ok((select ingredients->0->>'name' = 'Farinha de trigo' from recipes), 'a receita é gravada com os ingredientes');
update items set list_note = 'Pão caseiro: 1 × 1 kg', changed_at = now() where id = '10000000-0000-0000-0000-000000000001';
select t.ok((select list_note is not null from items where id = '10000000-0000-0000-0000-000000000001'), 'a anotação da lista é gravada');
select t.fails($q$ update recipes set ingredients = '{"a":1}', changed_at = now() $q$, 'ingredientes que não são lista são recusados');
select t.fails($q$ update recipes set ingredients = (select jsonb_agg(n) from generate_series(1, 61) n), changed_at = now() $q$, 'ingredientes demais são recusados');
select t.fails($q$ update recipes set name = ' ', changed_at = now() $q$, 'receita sem nome é recusada');
select t.fails($q$ delete from recipes $q$, 'não existe exclusão direta de receita');

do $$ begin raise notice '## Feiras planejadas'; end $$;
insert into plans (id, household_id, name, planned_on, limit_cents, changed_at)
  values ('60000000-0000-0000-0000-000000000001', t.get('casa')::uuid, 'Feira da semana', current_date, 15000, now() - interval '1 hour');
insert into plan_entries (id, household_id, plan_id, kind, recipe_id, times, changed_at)
  values ('70000000-0000-0000-0000-000000000001', t.get('casa')::uuid, '60000000-0000-0000-0000-000000000001', 'recipe',
          '50000000-0000-0000-0000-000000000001', 0.5, now() - interval '1 hour');
insert into plan_entries (id, household_id, plan_id, kind, name, quantity, unit, changed_at)
  values ('70000000-0000-0000-0000-000000000002', t.get('casa')::uuid, '60000000-0000-0000-0000-000000000001', 'item',
          'Farinha de trigo', 500, 'g', now() - interval '1 hour');
select t.ok((select count(*) = 2 from plan_entries where updated_by = auth.uid()), 'feira, receita e avulso são gravados');
select t.ok(t.affected($q$ update plans set name = 'Velha', changed_at = now() - interval '2 hours' $q$) = 0, 'mudança antiga na feira é ignorada');
select t.fails($q$ update plans set name = ' ', changed_at = now() $q$, 'feira sem nome é recusada');
select t.fails($q$ update plans set limit_cents = 0, changed_at = now() $q$, 'limite zero é recusado');
select t.fails($q$ insert into plan_entries (id, household_id, plan_id, kind, times, changed_at)
  values (gen_random_uuid(), t.get('casa')::uuid, gen_random_uuid(), 'recipe', 1, now()) $q$, 'receita sem dizer qual é recusada');
select t.fails($q$ insert into plan_entries (id, household_id, plan_id, kind, recipe_id, changed_at)
  values (gen_random_uuid(), t.get('casa')::uuid, gen_random_uuid(), 'recipe', gen_random_uuid(), now()) $q$, 'receita sem quantas vezes é recusada');
select t.fails($q$ insert into plan_entries (id, household_id, plan_id, kind, recipe_id, times, changed_at)
  values (gen_random_uuid(), t.get('casa')::uuid, gen_random_uuid(), 'recipe', gen_random_uuid(), 0, now()) $q$, 'receita zero vezes é recusada');
select t.fails($q$ insert into plan_entries (id, household_id, plan_id, kind, changed_at)
  values (gen_random_uuid(), t.get('casa')::uuid, gen_random_uuid(), 'item', now()) $q$, 'avulso sem nome é recusado');
select t.fails($q$ update plan_entries set unit = null, changed_at = now() where kind = 'item' $q$, 'quantidade sem medida é recusada');
select t.fails($q$ delete from plans $q$, 'não existe exclusão direta de feira');
select t.fails($q$ delete from plan_entries $q$, 'não existe exclusão direta de receita ou avulso da feira');

do $$ begin raise notice '## Cardápio, limite do mês e campos novos'; end $$;
insert into meals (id, household_id, day, recipe_id, changed_at)
  values ('80000000-0000-0000-0000-000000000001', t.get('casa')::uuid, current_date, gen_random_uuid(), now() - interval '1 hour');
insert into budgets (id, household_id, limit_cents, changed_at)
  values ('90000000-0000-0000-0000-000000000001', t.get('casa')::uuid, 80000, now() - interval '1 hour');
select t.ok((select updated_by = auth.uid() from meals) and (select updated_by = auth.uid() from budgets), 'cardápio e limite são gravados');
select t.ok(t.affected($q$ update budgets set limit_cents = 1, changed_at = now() - interval '2 hours' $q$) = 0, 'limite antigo que chega atrasado é ignorado');
select t.fails($q$ update budgets set limit_cents = 0, changed_at = now() $q$, 'limite do mês zero é recusado');
select t.fails($q$ delete from meals $q$, 'não existe exclusão direta do cardápio');
select t.fails($q$ delete from budgets $q$, 'não existe exclusão direta do limite');
update items set min_quantity = 2, min_unit = 'un', added_by = 'Ana', changed_at = now() where id = '10000000-0000-0000-0000-000000000001';
select t.ok((select min_quantity = 2 and added_by = 'Ana' from items where id = '10000000-0000-0000-0000-000000000001'), 'mínimo e quem pediu são gravados');
select t.fails($q$ update items set min_unit = null, changed_at = now() where id = '10000000-0000-0000-0000-000000000001' $q$, 'mínimo sem medida é recusado');
update markets set sector_order = array['limpeza', 'mercearia'], changed_at = now() where id = '20000000-0000-0000-0000-000000000001';
select t.ok((select sector_order[1] = 'limpeza' from markets where id = '20000000-0000-0000-0000-000000000001'), 'ordem dos setores é gravada');
select t.fails($q$ update stock_events set cents = -1, changed_at = now() $q$, 'valor negativo de desperdício é recusado');

select t.as('caio');
select t.ok((select count(*) = 0 from meals) and (select count(*) = 0 from budgets), 'quem é de fora não vê cardápio nem limite');
select t.fails($q$ insert into meals (id, household_id, day, recipe_id, changed_at)
  values (gen_random_uuid(), t.get('casa')::uuid, current_date, gen_random_uuid(), now()) $q$, 'quem é de fora não mexe no cardápio');
select t.fails($q$ insert into budgets (id, household_id, limit_cents, changed_at)
  values (gen_random_uuid(), t.get('casa')::uuid, 100, now()) $q$, 'quem é de fora não cria limite');
select t.ok(t.affected($q$ update budgets set limit_cents = 5, changed_at = now() $q$) = 0, 'quem é de fora não altera o limite');
select t.ok((select count(*) = 0 from plans) and (select count(*) = 0 from plan_entries), 'quem é de fora não vê feiras');
select t.fails($q$ insert into plans (id, household_id, name, changed_at)
  values (gen_random_uuid(), t.get('casa')::uuid, 'Intrusa', now()) $q$, 'quem é de fora não cria feira');
select t.fails($q$ insert into plan_entries (id, household_id, plan_id, kind, name, changed_at)
  values (gen_random_uuid(), t.get('casa')::uuid, '60000000-0000-0000-0000-000000000001', 'item', 'Intruso', now()) $q$,
  'quem é de fora não põe nada na feira');
select t.ok(t.affected($q$ update plans set name = 'Invadida', changed_at = now() $q$) = 0, 'quem é de fora não altera feira');
select t.ok((select count(*) = 0 from recipes), 'quem é de fora não vê receitas');
select t.fails($q$ insert into recipes (id, household_id, name, ingredients, changed_at)
  values (gen_random_uuid(), t.get('casa')::uuid, 'Intrusa', '[]', now()) $q$, 'quem é de fora não adiciona receita');
select t.ok((select count(*) = 0 from markets) and (select count(*) = 0 from products) and (select count(*) = 0 from prices),
  'quem é de fora não vê mercados, produtos nem preços');
select t.fails($q$ insert into prices (id, household_id, item_name, market_id, cents, unit, quantity, kind, happened_on, changed_at)
  values (gen_random_uuid(), t.get('casa')::uuid, 'Intruso', gen_random_uuid(), 100, 'un', 1, 'seen', current_date, now()) $q$,
  'quem é de fora não adiciona preço');
select t.ok(t.affected($q$ update markets set name = 'Invadido', changed_at = now() $q$) = 0, 'quem é de fora não altera mercado');
select t.ok((select count(*) = 0 from stock_events), 'quem é de fora não vê os registros');

do $$ begin raise notice '## Convidar e remover'; end $$;
select t.set('uid_ana', (select id::text from auth.users where email = 'ana'));
select t.set('uid_bia', (select id::text from auth.users where email = 'bia'));
select t.set('uid_caio', (select id::text from auth.users where email = 'caio'));
select t.as('bia');
select t.fails($q$ select public.create_invite(t.get('casa')::uuid) $q$, 'membro sem permissão não convida');
select t.fails($q$ select public.remove_member(t.get('casa')::uuid, t.get('uid_ana')::uuid) $q$, 'membro sem permissão não remove');
select t.fails($q$ select public.set_member_permission(t.get('casa')::uuid, t.get('uid_bia')::uuid, true) $q$, 'membro não libera a si mesmo');
select t.fails($q$ update household_members set can_manage = true $q$, 'não dá para se liberar direto na tabela');
select t.as('ana');
select public.set_member_permission(t.get('casa')::uuid, t.get('uid_bia')::uuid, true);
select t.as('bia');
select t.set('convite_bia', public.create_invite(t.get('casa')::uuid));
select t.fails($q$ select public.remove_member(t.get('casa')::uuid, t.get('uid_ana')::uuid) $q$, 'ninguém remove quem criou a casa');
select t.as('caio');
select public.join_household(t.get('convite_bia'), 'Caio');
select t.fails($q$ select public.create_invite(t.get('casa')::uuid) $q$, 'quem entra começa sem permissão');
select t.as('bia');
select public.set_member_permission(t.get('casa')::uuid, t.get('uid_caio')::uuid, true);
select t.as('caio');
select t.set('convite_caio', public.create_invite(t.get('casa')::uuid));
select t.ok(t.get('convite_caio') is not null, 'quem convidou pode liberar o convidado');
select t.fails($q$ select public.set_member_permission(t.get('casa')::uuid, t.get('uid_bia')::uuid, false) $q$, 'convidado não tira a permissão de quem o convidou');
select t.as('ana');
select public.remove_member(t.get('casa')::uuid, t.get('uid_caio')::uuid);
select t.as('caio');
select t.ok((select count(*) = 0 from items), 'quem foi removido não vê mais a casa');
select t.fails($q$ select public.join_household(t.get('convite_caio'), 'Caio') $q$, 'convite antigo não vale depois da remoção');
select t.as('bia');
select t.set('convite_bia2', public.create_invite(t.get('casa')::uuid));
select t.as('ana');
select public.set_member_permission(t.get('casa')::uuid, t.get('uid_bia')::uuid, false);
select t.as('caio');
select t.fails($q$ select public.join_household(t.get('convite_bia2'), 'Caio') $q$, 'sem permissão, os convites da pessoa caem');

do $$ begin raise notice '## Saída da casa'; end $$;
select t.as('ana');
select public.leave_household(t.get('casa')::uuid);
select t.ok((select count(*) = 0 from items where household_id = t.get('casa')::uuid), 'quem saiu não vê mais os itens');
select t.as('bia');
select t.ok((select role = 'owner' from household_members where household_id = t.get('casa')::uuid and user_id = auth.uid()), 'outra pessoa assume a casa');
select public.leave_household(t.get('casa')::uuid);
reset role;
select t.ok((select count(*) = 0 from households where id = t.get('casa')::uuid), 'casa sem ninguém é apagada');
select t.ok((select count(*) = 0 from items where household_id = t.get('casa')::uuid), 'e os dados vão junto');
select t.ok((select count(*) = 0 from prices where household_id = t.get('casa')::uuid)
  and (select count(*) = 0 from markets where household_id = t.get('casa')::uuid), 'inclusive preços e mercados');

do $$ begin raise notice '## Uso das ferramentas e administração'; end $$;
set role authenticated;
select t.as('ana');
select public.log_usage(jsonb_build_array(
  jsonb_build_object('day', current_date, 'event', 'lista', 'count', 3),
  jsonb_build_object('day', current_date, 'event', 'lista', 'count', 2),
  jsonb_build_object('day', current_date, 'event', 'escanear', 'count', 1),
  jsonb_build_object('day', current_date, 'event', 'DROP TABLE; <b>', 'count', 1),
  jsonb_build_object('day', current_date - 400, 'event', 'antigo', 'count', 1),
  jsonb_build_object('day', current_date + 30, 'event', 'futuro', 'count', 1),
  jsonb_build_object('day', current_date, 'event', 'exagero', 'count', 999999),
  jsonb_build_object('day', current_date, 'event', 'negativo', 'count', -5)));
select public.log_usage(jsonb_build_array(jsonb_build_object('day', current_date, 'event', 'lista', 'count', 5)));
select t.as('bia');
select public.log_usage(jsonb_build_array(jsonb_build_object('day', current_date, 'event', 'lista', 'count', 1)));
select t.fails($q$ select * from public.usage_daily $q$, 'ninguém lê a tabela de uso direto');
select t.fails($q$ insert into public.usage_daily (user_id, day, event, count) values (auth.uid(), current_date, 'x', 1) $q$, 'ninguém grava na tabela de uso direto');
select t.fails($q$ select * from public.app_admins $q$, 'ninguém lê quem administra');
select t.fails($q$ insert into public.app_admins (user_id) values (auth.uid()) $q$, 'ninguém se torna administrador sozinho');
select t.fails($q$ select public.log_usage('{"a":1}'::jsonb) $q$, 'uso fora do formato é recusado');
select t.ok(not public.is_admin(), 'conta comum não é administradora');
select t.fails($q$ select public.admin_metrics(30) $q$, 'conta comum não vê os números');
reset role;
select t.ok((select count = 10 from public.usage_daily where event = 'lista' and user_id = (select id from auth.users where email = 'ana')), 'o uso do mesmo dia é somado');
select t.ok((select count(*) = 0 from public.usage_daily where event not in ('lista', 'escanear', 'exagero')), 'nome estranho, data errada e número negativo ficam de fora');
select t.ok((select max(count) <= 1000 from public.usage_daily), 'um envio não infla a contagem sem limite');
insert into public.app_admins (user_id) select id from auth.users where email = 'caio';
set role authenticated;
select t.as('bia');
select public.log_usage((select jsonb_agg(jsonb_build_object('day', current_date, 'event', 'lixo_' || n, 'count', 1)) from generate_series(1, 90) n));
reset role;
select t.ok((select count(*) <= 60 from public.usage_daily where user_id = (select id from auth.users where email = 'bia')), 'uma conta não enche a tabela de uso');
delete from public.usage_daily where event like 'lixo_%';
set role authenticated;
select t.as('ana');
select t.set('casa3', public.create_household('Casa nova', 'Ana')::text);
select t.set('convite3', public.create_invite(t.get('casa3')::uuid));
insert into items (id, household_id, name, sector, location, status, changed_at)
  values (gen_random_uuid(), t.get('casa3')::uuid, 'Segredo da casa', 'mercearia', 'armario', 'tem', now());
select t.as('bia');
select public.join_household(t.get('convite3'), 'Bia');
select t.as('caio');
select t.ok(public.is_admin(), 'quem foi cadastrado administra');
select t.set('numeros', public.admin_metrics(30)::text);
select t.ok((t.get('numeros')::jsonb->>'accounts')::int = 3, 'conta as contas');
select t.ok((t.get('numeros')::jsonb->>'active')::int = 2, 'conta quem usou no período');
select t.ok((select (e->>'times')::int = 11 and (e->>'people')::int = 2
  from jsonb_array_elements(t.get('numeros')::jsonb->'tools') e where e->>'event' = 'lista'), 'soma vezes e pessoas por ferramenta');
select t.ok((t.get('numeros')::jsonb->'steps'->>'house')::int = 2 and (t.get('numeros')::jsonb->'steps'->>'item')::int = 2
  and (t.get('numeros')::jsonb->'steps'->>'purchase')::int = 0, 'conta até onde cada conta chegou');
select t.ok(t.get('numeros') !~* 'segredo|casa nova|ana|bia|00000000', 'os números não trazem nome, item nem identificação');
select t.ok((select count(*) = 0 from items where household_id = t.get('casa3')::uuid), 'quem administra não vê a despensa dos outros');

do $$ begin raise notice '## Excluir a conta'; end $$;
select t.as('ana');
select public.delete_my_account();
reset role;
select t.ok((select count(*) = 0 from auth.users where email = 'ana'), 'a conta some');
select t.ok((select count(*) = 0 from public.usage_daily where user_id = '00000000-0000-0000-0000-00000000000a'), 'o uso registrado some junto');
select t.ok((select role = 'owner' from public.household_members where household_id = t.get('casa3')::uuid), 'a casa continua com quem ficou, que passa a ser responsável');
select t.ok((select count(*) = 1 from public.items where household_id = t.get('casa3')::uuid), 'e os itens da casa continuam');
set role authenticated;
select t.as('bia');
select public.delete_my_account();
reset role;
select t.ok((select count(*) = 0 from public.households where id = t.get('casa3')::uuid), 'a casa de quem estava só é apagada junto');
select t.ok((select count(*) = 1 from auth.users), 'as outras contas não são tocadas');

do $$ begin raise notice '## Visitante sem login'; end $$;
set role anon;
select t.as('ninguem');
select t.fails($q$ select * from public.items $q$, 'visitante não lê itens');
select t.fails($q$ select * from public.prices $q$, 'visitante não lê preços');
select t.fails($q$ select public.my_households() $q$, 'visitante não chama as funções');
select t.fails($q$ select public.create_household('x', 'y') $q$, 'visitante não cria casa');
select t.fails($q$ select public.log_usage('[]'::jsonb) $q$, 'visitante não registra uso');
select t.fails($q$ select public.is_admin() $q$, 'visitante não consulta administração');
select t.fails($q$ select public.admin_metrics(30) $q$, 'visitante não vê os números');
select t.fails($q$ select public.delete_my_account() $q$, 'visitante não exclui conta');
reset role;
