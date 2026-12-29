-- Rode UMA vez no SQL Editor do Supabase, depois de criar sua conta no app e de rodar as migrações.
-- Troque o e-mail abaixo pelo e-mail da conta que vai administrar.
insert into public.app_admins (user_id)
select id from auth.users where email = 'SEU-EMAIL@exemplo.com'
on conflict do nothing;

-- Confere: deve aparecer uma linha com o seu e-mail.
select u.email from public.app_admins a join auth.users u on u.id = a.user_id;
