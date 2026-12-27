# Listaí

Aplicativo de celular (PWA) para controlar a feira: o que há em casa, o que está acabando, o que comprar e o que usar antes de vencer.

## O que já funciona

- **Receitas:** salvas para toda a casa, escrevendo os ingredientes como na receita ou colando a lista. Cada receita mostra o que há em casa, o que falta e quanto custa completar, em meia, uma, duas ou três receitas. O que falta vai para a lista, e "Fiz a receita" desconta da despensa.
- **Medidas:** xícara, copo e colheres convertidos para ml e, nos ingredientes conhecidos, para um peso aproximado; embalagens comparadas pelo tamanho do produto já registrado.
- **Receitas em inglês:** ao escrever ou colar os ingredientes, cups, tbsp, tsp, oz, lb, fl oz e stick viram as medidas do app, e os ingredientes comuns (flour, sugar, butter, eggs…) ganham o nome em português. No modo de preparo, temperaturas em °F aparecem também em °C. O texto do preparo não é traduzido.
- **Modo mercado:** leitura do código de barras pela câmera, por foto ou digitado; itens sem código escolhidos pelo nome; preço por unidade ou por kg.
- **Feiras planejadas:** em Lista → Planejadas, várias feiras ao mesmo tempo (do dia, da semana ou do mês), com receitas e itens avulsos. Cada uma soma os ingredientes, desconta o que há em casa (a de data mais próxima primeiro), mostra a previsão e um limite opcional, vai para a lista e, ao ser concluída, guarda a previsão para comparar com a compra.\n- **Preço por foto:** ao registrar um preço, dá para fotografar a etiqueta da prateleira. A leitura é feita no próprio celular (a foto não é enviada) e o valor fica no campo para conferir. Na primeira vez é preciso internet, para baixar o leitor (cerca de 5 MB).
- **Gastos:** quanto a casa gastou em cada um dos últimos 6 meses, as compras de cada mês e os preços que mais mudaram.
- **Carrinho e previsão:** o total do carrinho mais a estimativa do que falta na lista, comparados com a última feira. Finalizar guarda os itens em casa com quantidade e validade.
- **Preços e mercados:** anotar um preço dizendo o mercado e a data, histórico com gráfico, preço anterior na hora da compra e onde o quilo ou litro sai mais em conta.
- **Despensa:** cadastro manual, situação (Tem, Acabando, Falta), local, quantidade, validade e marca preferida. O setor e o local são sugeridos pelo nome.
- **Alerta de validade (opcional):** cada item com validade escolhe quando avisar (no dia, 1, 3, 7, 15 ou 30 dias antes) ou não avisar. Os alertas aparecem no Início e como um número na barra. O aviso só aparece com o app aberto.
- **Lista de compras:** montada com o que está acabando ou faltando, agrupada por setor do mercado.
- **Casa compartilhada:** conta por e-mail e senha, convite por link e sincronização entre os aparelhos (requer Supabase, veja [docs/supabase.md](docs/supabase.md)).
- Funciona sem internet depois de publicado em HTTPS e tem tema claro e escuro.

O nome de um produto novo é buscado no [Open Food Facts](https://world.openfoodfacts.org) (licença ODbL); só o código de barras é enviado, e muitos produtos podem não estar lá. As fases estão em [docs/projeto.md](docs/projeto.md).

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
| Leitor de código de barras | barcode-detector (motor ZXing) e o leitor nativo do navegador |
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

Para ver no celular, conecte-o à mesma rede Wi-Fi e abra o endereço "Network" que o comando mostra. Sem HTTPS o app funciona, mas não pode ser instalado nem abrir sem internet, e a câmera ao vivo fica bloqueada (use "Tirar foto do código" ou digite).

## Publicar

`npm run build` gera a pasta `dist/`. O [vercel.json](vercel.json) já traz os cabeçalhos de segurança para a Vercel; as variáveis do `.env.example` são cadastradas no painel.

## Testes

| Comando | O que confere |
|---|---|
| `npm run check` | lint, formatação, tipos e testes unitários |
| `npm run test:e2e` | uso real no Google Chrome, em tela de celular, com Supabase simulado |
| `npm run test:db` | migrações e regras de acesso em um PostgreSQL temporário (Podman ou Docker) |
| `npm run test:isolamento` | no projeto Supabase **real** (`.env.local`): visitante sem login e uma segunda conta tentam ler e alterar a casa de outra pessoa. Pede e-mail e senha de duas contas no terminal |

## Pastas

| Pasta | Conteúdo |
|---|---|
| `src/domain/` | Regras puras, sem tela nem armazenamento |
| `src/data/` | Armazenamento no aparelho, sincronização, Supabase e busca de produtos |
| `src/screens/`, `src/ui/` | Telas e componentes |
| `supabase/` | Migrações do banco e testes |
| `tests/` | Testes unitários e no navegador |
