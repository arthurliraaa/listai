# Ligar o compartilhamento da casa (Supabase)

O app publicado exige login, então estes passos são obrigatórios. Sem eles, no computador, o app funciona só com os dados do aparelho.

1. Crie um projeto em <https://supabase.com> (escolha a região de São Paulo).
2. Abra **SQL Editor** e execute, uma única vez cada e nesta ordem, o conteúdo de:
   1. [`supabase/migrations/20261128000000_inicial.sql`](../supabase/migrations/20261128000000_inicial.sql)
   2. [`supabase/migrations/20261128010000_alerta_validade.sql`](../supabase/migrations/20261128010000_alerta_validade.sql)
   3. [`supabase/migrations/20261128020000_precos.sql`](../supabase/migrations/20261128020000_precos.sql)
   4. [`supabase/migrations/20261128030000_receitas.sql`](../supabase/migrations/20261128030000_receitas.sql)
   5. [`supabase/migrations/20261226000000_feiras_planejadas.sql`](../supabase/migrations/20261226000000_feiras_planejadas.sql)
   6. [`supabase/migrations/20261227000000_permissoes.sql`](../supabase/migrations/20261227000000_permissoes.sql)
   7. [`supabase/migrations/20261228000000_uso_e_conta.sql`](../supabase/migrations/20261228000000_uso_e_conta.sql)
   8. [`supabase/migrations/20261229000000_economia_e_rotina.sql`](../supabase/migrations/20261229000000_economia_e_rotina.sql)

   Em um projeto que já tinha parte delas, rode só as que faltam, em ordem, **antes** de usar a versão nova do app. Sem elas, os dados novos não sincronizam (e, sem a quarta, os itens também não).
3. Em **Authentication → URL Configuration**, informe em *Site URL* o endereço do app (para testar no computador, `http://localhost:5600`) e inclua `http://localhost:5600/casa` em *Redirect URLs*.
4. Em **Authentication → Sign In / Providers → Email**:
   - defina a senha mínima de 8 caracteres;
   - decida sobre **Confirm email**. O envio de e-mail incluído no Supabase é bastante limitado (poucas mensagens e, em projetos novos, apenas para endereços da própria equipe). Para a confirmação funcionar para a família, configure um SMTP próprio. Para um primeiro teste, é possível desligar a confirmação, sabendo que então qualquer pessoa pode criar conta com qualquer e-mail (ela continua sem acesso à sua casa sem um convite).
   - **Senha:** o projeto novo exige letra minúscula, maiúscula, número e símbolo, além do mínimo de caracteres (opção *Password requirements*). O app explica isso ao criar a conta.
   - **Confirm email desligado** (a mudança pode demorar a valer: no teste de 26/12/2026 levou bem mais de um minuto): na tela *Sign In / Providers → User Signups*, desligar essa opção deixa a pessoa **entrar sem confirmar o e-mail**, mas o cadastro continua sem devolver a sessão. Por isso o app tenta entrar logo depois de criar a conta. Se o projeto exigir confirmação, o app avisa que enviou o link.
5. Copie `.env.example` para `.env.local` e preencha `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` com a *Project URL* e a chave pública (*anon* ou *publishable*) de **Project Settings → API**. **Nunca** use a chave `service_role` ou *secret*.
6. Pare e inicie de novo o `npm run dev`.
7. Abra o app, crie a conta, crie a casa e envie o convite.
8. Para ver o painel **Uso do Listaí**, troque o e-mail em [`supabase/tornar-admin.sql`](../supabase/tornar-admin.sql) pelo da sua conta **no SQL Editor** (não salve o e-mail no arquivo) e rode uma vez. O painel aparece em **Casa**.

Ao publicar o app, atualize o *Site URL* e o *Redirect URLs* com o endereço publicado (incluindo `/casa`) e cadastre as duas variáveis no serviço de hospedagem.

## Conferir a segurança (antes de convidar alguém)

Crie uma segunda conta pelo painel (*Authentication → Users → Add user*, marcando *Auto Confirm User*) e rode:

```bash
npm run test:isolamento
```

O teste entra com as duas contas e tenta ler e alterar a casa da outra. O resultado esperado é **0 falharam**. Sem conta, `npm run test:isolamento -- --so-anonimo` confere só o que um visitante consegue. Repita depois de qualquer migração nova.

Última execução: 26/12/2026, 13 de 13 como visitante e 36 de 36 com duas contas.

## Pontos a conferir

- O plano gratuito costuma pausar projetos sem uso por cerca de uma semana. Confira a regra atual no site.
- O convite vale por 7 dias e permite a entrada de quem tiver o link. Cada casa aceita até 20 pessoas.
- **Envio de e-mail:** com *Confirm email* desligado, qualquer pessoa cria a conta e entra na hora, mesmo com e-mail fora da equipe (testado em 26/12/2026). O envio gratuito do Supabase só entrega para endereços da equipe e tem limite por hora, então um envio próprio (SMTP) só é necessário quando o app ganhar recuperação de senha ou quando for preciso confirmar e-mails.
- Para criar contas de teste sem e-mail: *Authentication → Users → Add user*, marcando *Auto Confirm User*.

## Recuperação de senha

1. Em **Authentication → URL Configuration → Redirect URLs**, inclua `https://SEU-ENDERECO/casa/nova-senha` (e `http://localhost:5600/casa/nova-senha` para testar no computador).
2. O envio gratuito do Supabase só entrega para endereços da equipe do projeto. Para a família receber o link, configure um SMTP próprio em **Project Settings → Authentication → SMTP**.

## Entrar com o Google

O botão aparece sozinho no app quando o Google é ligado no painel. Faça nesta ordem:

1. **Confirmação de e-mail primeiro.** Em **Authentication → Sign In / Providers → User Signups**, ligue *Confirm email* (exige o SMTP próprio). Sem ela, alguém pode criar antes uma conta com o e-mail de outra pessoa e, quando a dona entrar pelo Google, as duas ficam na mesma conta. Contas criadas com a confirmação desligada já contam como confirmadas: confira a lista em *Users* e apague as que ninguém reconhece.
2. No [Google Cloud](https://console.cloud.google.com/auth/clients), crie um cliente OAuth do tipo **Aplicativo da Web**:
   - *Origens JavaScript autorizadas*: o endereço do app;
   - *URIs de redirecionamento autorizados*: `https://SEU-PROJETO.supabase.co/auth/v1/callback`.
   - Em **Público-alvo**, publique o app; em modo de teste, só entram os e-mails cadastrados ali.
3. Em **Authentication → Sign In / Providers → Google**, ligue e cole o *Client ID* e o *Client Secret*. O segredo fica só no painel, nunca no projeto.
4. Em **Authentication → URL Configuration → Redirect URLs**, inclua `https://SEU-ENDERECO/entrar` (e `http://localhost:5600/entrar` para testar no computador).
