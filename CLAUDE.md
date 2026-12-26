# Listaí — guia para agentes

PWA de despensa e feira. TypeScript estrito, React 19, React Router, Tailwind CSS 4, Vite, Supabase. Produto e fases em [docs/projeto.md](docs/projeto.md).

## Camadas
| Camada | Pasta | Regra |
|---|---|---|
| Domínio | `src/domain/` | Regras puras. Sem React, DOM nem armazenamento. |
| Dados | `src/data/`, `supabase/` | `store.ts` (aparelho), `sync.ts`, `remote.ts` (único que fala com o Supabase), `lookup.ts` (único que fala com o Open Food Facts), `session.ts`. |
| Interface | `src/screens/`, `src/ui/` | Componentes. Chamam o domínio; não repetem regras. Leem os dados por `useSession()`. |

## Regras
- `dangerouslySetInnerHTML` só em `ui/Art.tsx`, com desenhos fixos do próprio app.
- Toda mudança de registro passa pelo domínio, que atualiza `changedAt`. Exclusão é `deletedAt`.
- Campo novo: `domain/types.ts`, `domain/rows.ts`, migração nova em `supabase/migrations/`, teste em `supabase/tests/` e valor padrão para dados já salvos em `data/store.ts`.
- Migrações: o agente escreve, quem executa em um projeto real é a pessoa usuária. Não editar migração já aplicada.
- Cores vêm dos tokens de `src/index.css` (valem nos dois temas).
- Dinheiro é inteiro em centavos (`domain/money.ts`).
- Receitas: regras em `domain/recipes.ts`, medidas em `domain/units.ts`, feiras planejadas em `domain/plans.ts` (o que falta comprar é calculado, nunca salvo), receita colada inteira (em inglês ou traduzida pelo navegador) em `domain/recipeImport.ts`, inglês em `domain/english.ts` e °F em `domain/temperature.ts`. Ingredientes vão inteiros dentro da receita; o que vem do servidor passa por `cleanIngredients`.
- Carrinho e feiras são registros de preço (`kind`: `seen`, `cart`, `bought`); as mudanças passam por `domain/shopping.ts`.
- `zxing-wasm` fica com a versão exata pedida por `barcode-detector` (há teste). O motor `.wasm` é servido pelo app.
- Novo endereço externo: liberar na política de segurança de `vercel.json` (os testes E2E do leitor a aplicam).
- Antes de concluir: `npm run check`; se mexeu na interface, `npm run test:e2e`; se mexeu no banco, `npm run test:db` e, depois de rodar a migração num projeto real, `npm run test:isolamento`.
