# Listaí

Aplicativo de celular (PWA) para controlar a feira: o que há em casa, o que está acabando, o que comprar e o que usar antes de vencer.

## O que já funciona (fase 1)

- **Despensa:** cadastro manual, situação (Tem, Acabando, Falta), local, quantidade, validade e marca preferida. O setor e o local são sugeridos pelo nome.
- **Alerta de validade (opcional):** cada item com validade escolhe quando avisar (no dia, 1, 3, 7, 15 ou 30 dias antes) ou não avisar. Os alertas aparecem no Início e como um número na barra. O aviso só aparece com o app aberto.
- **Lista de compras:** montada com o que está acabando ou faltando, agrupada por setor do mercado.
- **Casa compartilhada:** conta por e-mail e senha, convite por link e sincronização entre os aparelhos (requer Supabase, veja [docs/supabase.md](docs/supabase.md)).
- Funciona sem internet depois de publicado em HTTPS e tem tema claro e escuro.

Ainda não há leitor de código de barras, preços nem receitas. As fases estão em [docs/projeto.md](docs/projeto.md).

## Tecnologias

| Para quê | Ferramenta |
|---|---|
| Linguagem | TypeScript |
| Interface | React 19 e React Router |
| Estilo | Tailwind CSS 4 |
| Build e servidor local | Vite |
| Instalação e uso sem internet | vite-plugin-pwa (Workbox) |
| Banco, login e tempo real | Supabase (PostgreSQL) |
| Validação | Zod |
| Ícones | Lucide |
| Testes | Vitest e Playwright |
| Qualidade do código | ESLint e Prettier |

## Rodar no computador

Requer Node 22.22 ou mais novo.

```bash
npm install
npm run dev
```

Abra <http://localhost:5600>. Sem Supabase configurado, os dados ficam só no navegador.

Para ver no celular, conecte-o à mesma rede Wi-Fi e abra o endereço "Network" que o comando mostra. Sem HTTPS o app funciona, mas não pode ser instalado nem abrir sem internet.

## Publicar

`npm run build` gera a pasta `dist/`. O [vercel.json](vercel.json) já traz os cabeçalhos de segurança para a Vercel; as variáveis do `.env.example` são cadastradas no painel.

## Testes

| Comando | O que confere |
|---|---|
| `npm run check` | lint, formatação, tipos e testes unitários |
| `npm run test:e2e` | uso real no Google Chrome, em tela de celular, com Supabase simulado |
| `npm run test:db` | migrações e regras de acesso em um PostgreSQL temporário (Podman ou Docker) |

## Pastas

| Pasta | Conteúdo |
|---|---|
| `src/domain/` | Regras puras, sem tela nem armazenamento |
| `src/data/` | Armazenamento no aparelho, sincronização e Supabase |
| `src/screens/`, `src/ui/` | Telas e componentes |
| `supabase/` | Migrações do banco e testes |
| `tests/` | Testes unitários e no navegador |
