# 🛒 Listaí · Projeto

> Controlar a feira de uma casa pelo celular: o que há em casa, o que falta, quanto custou em cada mercado e o que precisa ser usado antes de estragar.

**No ar:** <https://listai-pi.vercel.app> · **Telas:** [desenhos](https://claude.ai/artifact/Y55xSmmYtZeUoR9Q1T3kwD) e [Figma](https://www.figma.com/design/F40NPPDTwbKMXxJaSNAp9N)

## Sumário

- [Situação atual](#-situação-atual)
- [Decisões](#-decisões)
- [Regras da despensa e da lista](#-fase-1--despensa-e-lista)
- [Regras do mercado e dos preços](#-fase-2--mercado-e-preços)
- [Regras das receitas](#-fase-3--receitas)
- [Feira planejada](#-feira-planejada)
- [Sincronização](#-sincronização)
- [Para estudar](#-para-estudar)

---

## 📍 Situação atual

| Fase | Entrega | Situação |
|:---:|---|---|
| **1** | Casa compartilhada, despensa, setores, lista, cadastro manual, validade e desperdício | ✅ No ar e usada no celular (26/12/2026) |
| **2** | Código de barras, modo mercado, mercados, preços, histórico e previsão | ✅ Feita · 🧪 testar no mercado |
| **3** | Receitas salvas, conversões de medidas e envio do que falta para a lista | ✅ Feita · 🧪 testar com receitas da casa |
| **Feira planejada** | Várias feiras ao mesmo tempo, com receitas, avulsos, previsão e limite | ✅ Feita · 🎨 faltam desenhos |
| **4** | Foto da etiqueta e gráficos de gastos | ✅ Feita · 🧪 testar com etiqueta real |
| **4** | QR Code do cupom fiscal | ⏳ A fazer |

### Melhorias de uso (27/12/2026)

Letras maiores e opção "Letras grandes", "Esqueci a senha", sugestões ao digitar, itens iniciais de uma vez, compartilhar a lista, tela acesa na compra, "Repetir feira", botão "Escanear" com nome e desenhos próprios dos itens comuns. Falta testar no celular.

### Entrada, painel e melhorias (28/12/2026)

- **Entrada:** apresentação em `/` para quem não entrou e login obrigatório. Sem conta, qualquer endereço leva a `/entrar`, e depois do login abre a tela pedida. O que estava só no aparelho continua guardado, e o Início oferece levar para a casa. A trava é de tela; quem protege os dados são as regras do banco.
- **Uso das ferramentas:** contagem por conta, dia e ferramenta (`src/domain/usage.ts`), guardada no aparelho e enviada ao sincronizar. O painel `/admin` mostra totais de 7, 30 ou 90 dias. O servidor confere a permissão, e admin só se cria pelo SQL Editor.
- **Conta:** baixar os dados em JSON e excluir a conta. Se a pessoa é a única da casa, os dados da casa também são apagados.
- **Lista:** vários itens de uma vez, digitados ou colados; marcados vão para "No carrinho"; tela enxuta durante a compra; sugestão de reposição pela mediana dos intervalos, a partir de três compras.
- **Despensa e Início:** situação pela etiqueta, filtro "Vencendo", três alertas no Início e a tela "Desperdício".
- **Finalizar:** pergunta a validade de hortifrúti, açougue, frios e padaria (menos o que vai para o freezer).
- **Geral:** "Voltar" leva à tela anterior, contorno dos campos com contraste de 3:1 e atalhos no ícone do app.
- **Computador:** a partir de 1024 px, menu lateral em todas as telas (`SideNav`), Início, Lista, Despensa, Receitas, Feiras e painel em colunas, e as demais telas centralizadas. O celular continua sendo o foco.
- **Ficou de fora:** aviso de validade com o app fechado e leitura do QR do cupom. Os dois precisam de um servidor, e o QR também de um cupom real para testar.

### Economia e rotina (29/12/2026)

Onde comprar a lista, limite de gasto do mês, gasto por setor, aviso de preço bom, desperdício em reais, quantidade mínima, ordem dos setores por mercado, quem pediu e quem pegou, cardápio da semana (`/cardapio`) e "O que tem pra comer?" (`/comer`). A migração `20261229000000_economia_e_rotina.sql` foi aplicada em 29/12/2026; o teste de visitante passou (21 de 21) e falta repetir o completo, com duas contas. Falta testar no celular. Fora desta entrega, por precisarem de servidor: avisos com o app fechado e QR do cupom.

### Pendências

- [ ] Repetir `npm run test:isolamento` (a migração `20261228000000_uso_e_conta.sql` foi aplicada em 28/12/2026).
- [ ] Recuperação de senha: incluir `/casa/nova-senha` nas Redirect URLs e configurar o SMTP (docs/supabase.md).
- [ ] Notificações de validade com o app fechado (exige servidor).

- [ ] QR Code do cupom: precisa do link de um cupom real e de um servidor.
- [ ] Testar no mercado a câmera e a foto de uma etiqueta.
- [ ] Testar o convite com uma segunda pessoa.
- [ ] Decidir o envio de e-mails (o SMTP embutido do Supabase pode recusar o cadastro de outras pessoas).
- [ ] Figma: telas E, F e visão geral.

---

## 🧭 Decisões

| Tema | Decisão |
|---|---|
| **Quem usa** | Todas as pessoas da casa, em Android e iPhone (PWA) |
| **Onde compra** | Paraíba, em mercados físicos e lojas online |
| **Despensa** | Três situações (Tem, Acabando, Falta); quantidade e validade são opcionais |
| **Tecnologia** | TypeScript, React, Vite, Tailwind CSS e Supabase (lista completa no [README](../README.md)) |
| **Hospedagem** | Vercel, com banco e login no Supabase (região de São Paulo) |
| **Endereço** | `listai.vercel.app` já pertence a outro projeto, por isso o sufixo `-pi` |
| **Visual** | Orgânico e minimalista, com tema claro e escuro |

---

## 🥫 Fase 1 · Despensa e lista

- Entra na lista o que está "Acabando" ou "Falta", além do que for adicionado à mão.
- Marcar "Falta" limpa quantidade e validade.
- Finalizar a compra devolve os itens marcados para "Tem". Se algum ainda tinha quantidade ou validade em casa, o app pergunta antes: os confirmados somam com a compra e ficam com a validade mais próxima; os outros são substituídos. Sem a quantidade comprada (ou com medidas que não se somam), a quantidade fica em branco.
- Quem criou a casa convida e remove, e pode liberar isso a outra pessoa; quem convidou também pode liberar o próprio convidado. Remover alguém ou tirar a permissão cancela os convites.
- "Usei" desconta uma unidade; no último, o item vai para a lista. "Estragou" registra desperdício.
- Alerta de validade é opcional, escolhido por item (padrão: 7 dias antes; pode ser desligado). "Use primeiro" e o número na barra mostram só itens com alerta ativo. Item vencido aparece marcado na despensa mesmo sem alerta.
- Os alertas aparecem apenas dentro do app. Avisar com o app fechado exige notificações enviadas por um servidor (Web Push), ainda não feito.

---

## 🏪 Fase 2 · Mercado e preços

- Um **produto** é uma marca e embalagem de um tipo (o item da lista). É reconhecido pelo código de barras ou, sem código, por tipo, marca e tamanho.
- "Só anotar o preço" não mexe na despensa nem na lista. "Adicionar ao carrinho" cria o item se preciso e o marca na lista.
- Tirar do carrinho ou desmarcar na lista mantém o preço no histórico como anotado.
- Finalizar a compra guarda em casa o que está marcado ou no carrinho, com a quantidade e a validade informadas, e registra a feira.
- **Preço anterior:** de preferência o mesmo produto, depois o mesmo mercado, depois a marca preferida, e por fim o mais recente.
- **Previsão:** carrinho mais a estimativa de cada item da lista sem preço de hoje (preço anterior vezes a quantidade levada na última feira, ou 1). Itens sem preço anterior ficam de fora e são avisados; a comparação com a última feira só aparece quando nenhum ficou de fora.
- Códigos de 13 dígitos começados em 2 são de balança, valem só no mercado e não são cadastrados.
- A câmera ao vivo exige HTTPS.

---

## 🍲 Fase 3 · Receitas

- O ingrediente é o item da despensa com o mesmo nome (singular e plural valem igual). "Leite" e "Leite condensado" são itens diferentes.
- Item com situação "Tem" e sem quantidade conta como suficiente.
- Peso a partir de volume usa uma tabela aproximada de ingredientes comuns (`src/domain/units.ts`).
- A compra sugerida usa o tamanho da embalagem do último produto registrado. Sem tamanho ou preço que sirva de base, a linha fica sem valor; quantidades em "un" não recebem valor, porque o preço pode ser de uma cartela ou de um maço.
- Enviar para a lista anota no item a receita e quanto comprar; anotações de receitas diferentes se somam no texto.
- "Fiz a receita" desconta o que dá para medir e avisa o que precisa ser conferido; dá para desfazer.
- A sugestão "Aproveite o que vence" usa os itens com alerta de validade ativo.

### Situação de cada ingrediente

| Situação | Quando aparece |
|---|---|
| **Tem** | Há o suficiente em casa |
| **Faltam X** | Há menos do que a receita pede |
| **Falta** | Não está na despensa ou está marcado como falta |
| **Conferir** | Vencido, acabando sem quantidade, ou medidas que não dá para comparar |
| **Não controla** | Água e gelo |

### Medidas

| Medida | Volume |
|---|---:|
| Xícara | 240 ml |
| Copo | 200 ml |
| Colher de sopa | 15 ml |
| Colher de chá | 5 ml |

### Receita colada inteira (26/12/2026)

Na receita nova, "Colar receita copiada" separa nome, rendimento, ingredientes e modo de preparo (`domain/recipeImport.ts`). São pistas, não um formato fixo: a pessoa confere antes de salvar, e o que ela já tinha digitado não é apagado.

### Receitas em inglês (26/12/2026)

- **Medidas:** cup = xícara (a americana tem 236,6 ml e o app usa 240 ml), tbsp = colher de sopa, tsp = colher de chá, pinch ou dash = pitada, clove = dente, can = lata, package = pacote, jar = pote, bottle = garrafa. Oz, lb, fl oz, pint, quart, gallon e stick (de manteiga, 113 g) viram g ou ml, arredondados de 5 em 5. Se a linha traz o valor métrico entre parênteses ("1 cup (120 g) flour"), vale o métrico.
- **Nomes:** um dicionário de cerca de 110 ingredientes comuns (`src/domain/english.ts`). Palavras de preparo ("large", "chopped", "unsalted", "sifted") são ignoradas. O que não está no dicionário fica como foi escrito. Algumas escolhas são suposições: flour = farinha de trigo, pepper = pimenta-do-reino, heavy cream = creme de leite fresco.
- **Temperaturas:** no detalhe da receita, 350°F, 350 degrees F, 350F e faixas como 350-375°F ganham "(≈ 175 °C)", arredondado de 5 em 5 °C a partir de 100 °C. Um "350 F" solto, ou "2F", não é convertido. Se o texto já traz o Celsius, nada muda. O texto salvo não é alterado.
- **Fora do escopo:** traduzir o modo de preparo e o nome da receita (exigiria um serviço de tradução e um servidor; hoje use o tradutor do navegador), gas mark e medidas imperiais britânicas (a pint britânica, por exemplo, tem 568 ml).

---

## 📅 Feira planejada

> ✅ Pronta: as 5 entregas foram feitas.

### Regras decididas

- Várias feiras abertas ao mesmo tempo (do dia, da semana ou do mês).
- Em cada uma entram e saem receitas e itens avulsos.
- Ingrediente repetido soma em uma linha, descontando o que há em casa.
- Remover uma receita tira só o que ela pedia; o que foi adicionado à mão fica.
- Cada feira mostra a previsão pelos preços anteriores, avisa os itens sem preço e aceita um limite opcional.

### Propostas (confirmadas em 26/12/2026)

1. Passar do limite só avisa.
2. O estoque não é descontado duas vezes: a feira mais próxima fica com o que há em casa; as seguintes enxergam só o que sobra.
3. Finalizar uma feira recalcula as outras (acontece sozinho, ver "Ideia central").
4. A lista atual continua como a feira do dia a dia, ao lado das planejadas.

### Decisões extras (confirmadas em 26/12/2026)

- **Item avulso:** entra como uma necessidade comum (soma com as receitas e desconta o estoque). Avulso sem quantidade significa "comprar uma unidade", sem descontar.
- **Uma receita aparece uma vez por feira**, com a quantidade escolhida (meia, 1, dobro, triplo). Para duplicar, muda-se a quantidade.
- **Só uma data**, a prevista para a compra. "Dia, semana ou mês" fica no nome. A data também define quem fica com o estoque primeiro.
- **Ao concluir** a feira, guarda-se a previsão e a compra feita, para comparar depois. Isso não dá para reconstruir mais tarde.
- **Onde fica na tela:** dentro de Lista, com a escolha "Dia a dia | Planejadas". A barra inferior não muda.

### Decididas ao programar o cálculo (confirmadas em 26/12/2026)

- **Avulso sem quantidade que uma receita já vai comprar:** não soma outra unidade.
- **Sobra de compra não passa de uma feira para outra:** só o que já está em casa é dividido. Duas feiras que pedem 500 g de farinha, sem nada em casa, preveem um pacote cada.

### Decididas ao programar a compra (confirmadas em 26/12/2026)

- **Previsão guardada:** é a do envio para a lista (ou, sem envio, a do momento de concluir).
- **Atualizar a lista não apaga item:** o que a feira deixou de pedir perde a anotação; se falta em casa, continua na lista.
- **Duas feiras abertas não podem ter o mesmo nome**, porque é o nome que aparece na lista.

### Ideia central

A feira planejada **não guarda ingredientes nem a lista de compras**. Guarda só "quais receitas (e quanto)" e "quais itens avulsos". O que falta comprar é **calculado na hora** a partir disso, da despensa e dos preços. Por isso:

- remover uma receita tira só a parte dela, sem conta especial;
- mudar uma receita ou comprar algo atualiza todas as feiras sozinho;
- duas pessoas mexendo ao mesmo tempo não se atrapalham (cada receita ou avulso é um registro próprio).

### O que se reaproveita

- **Receitas:** `checkRecipe` já soma ingredientes repetidos, converte medidas, desconta o estoque e sugere a compra por embalagem. Uma feira vira uma "receita virtual" (todos os ingredientes das receitas na quantidade escolhida, mais os avulsos) e passa pela mesma conferência. `parseIngredient` lê o avulso digitado ("500 g de farinha"). `cookRecipe` mostra como descontar estoque no papel, e serve para a regra 2.
- **Previsão:** o preço por linha e o total com itens sem preço (`summary`) já existem. O cartão da previsão e o aviso de "itens sem preço" são reaproveitados na tela.
- **Lista, carrinho e finalização:** `finishShopping` não muda. Enviar a feira para a lista reaproveita `addMissingToList` (a anotação da lista já aceita várias origens).
- **Sincronização:** as coleções, o desfazer (`actions.apply`) e os dados já salvos antes (as coleções novas começam vazias) funcionam como estão.
- **Novo:** `domain/plans.ts` (junção das fontes, reserva de estoque por data, limite) e as telas.

### O que muda no banco (migração nova, nada nas tabelas existentes)

- `plans`: nome, data prevista (opcional), limite em centavos (opcional), `done_on` (vazio = aberta), `purchase_id` e previsão em centavos guardadas ao concluir.
- `plan_entries`: um registro por receita ou avulso. Colunas: feira, tipo (`recipe` ou `item`), receita e quantidade (para receita), nome, quantidade e medida (para avulso). Regra no banco: receita exige receita e quantidade maior que zero; avulso exige nome.
- Mesmo padrão das outras: casa dona do registro, exclusão marcada, acesso só para quem é da casa, aviso em tempo real.
- Ao levar dados do aparelho para a casa, as entradas passam a apontar para o código **novo** da receita, ou para a receita de mesmo nome que a casa já tinha.

### Casos difíceis

1. **Estoque entre feiras:** a ordem é pela data (sem data, por último). Mudar uma data muda quanto sobra para as outras; a tela diz "considera o que a feira X já usa".
2. **Item "Tem" sem quantidade** conta como suficiente e não reserva nada.
3. **Receita editada ou excluída:** a feira acompanha a edição; receita excluída aparece como "receita excluída" e não pede nada, com botão para remover.
4. **A mesma receita adicionada por duas pessoas ao mesmo tempo** gera duas entradas, que somam (a tela as junta e avisa).
5. **Medidas que não se somam** (gramas e unidades do mesmo ingrediente) ficam em linhas separadas, como já ocorre nas receitas.
6. **Itens sem preço ou sem tamanho de embalagem:** ficam de fora da soma; o total é um mínimo, e o limite avisa "pode passar".
7. **Comprar uma feira:** o botão envia o que falta para a lista, com a anotação da feira. A compra e o carrinho continuam os de hoje. Duas feiras enviadas somam na mesma linha da lista.
8. **Concluir:** depois de finalizar a compra, "Concluir feira" guarda previsão e compra e tira a feira do cálculo de estoque. Concluir com itens ainda faltando pede confirmação. O total real é o da compra inteira (pode incluir itens de fora da feira).
9. **Lista que ficou desatualizada** se a feira mudar depois de enviada: a tela avisa e oferece "atualizar a lista".
10. **Feira com data vencida e não concluída:** aparece como atrasada; nada acontece sozinho.

### Casos de uso (UC) e onde aparecem no desenho

No [Figma](https://www.figma.com/design/F40NPPDTwbKMXxJaSNAp9N), cada tela tem ao lado a lista dos UC que ela cobre, em tema claro e escuro.

| UC | Caso de uso | Telas |
|---|---|---|
| UC1 | Criar feira (nome, data prevista, limite opcional) | A, G |
| UC2 | Comparar feiras abertas e suas previsões | A |
| UC3 | Adicionar receita, com quantidade (meia, 1, dobro, triplo) | B, D |
| UC4 | Adicionar item avulso, escrito como numa receita | B, D2 |
| UC5 | Ver o que falta: soma, desconto do estoque e compra por embalagem | B, D2 |
| UC6 | Remover receita sem tirar os avulsos | B, C |
| UC7 | Acompanhar previsão e limite (passar do limite só avisa) | B, C, G |
| UC8 | Itens sem preço ficam de fora e o total vira mínimo | B, C |
| UC9 | Estoque dividido por data entre as feiras | A, B |
| UC10 | Comprar esta feira (enviar para a lista Dia a dia) | B, E |
| UC11 | Lista desatualizada: atualizar depois de a feira mudar | E |
| UC12 | Concluir feira (guarda previsão e compra; as outras recalculam) | B, F |
| UC13 | Casos de borda: feira atrasada e receita excluída | A, C |

Estado do desenho (26/12/2026): feitas A (lista de feiras), G (nova feira), B (detalhe), C (acima do limite), D (adicionar receita) e D2 (adicionar avulso). **Faltam** E (lista com anotações da feira e aviso de lista desatualizada) e F (concluir feira, com previsão x compra) e a página de visão geral. O limite mensal de chamadas do Figma no plano gratuito foi atingido antes de terminar.

### Entregas

| # | Entrega | Tamanho | Pronto quando |
|---|---|---|---|
| 1 | Banco e dados: migração, tipos, `rows`, sincronização, levar para a casa com ligação das receitas | M | `test:db` passa com casos novos (acesso entre duas casas, registros inválidos); testes de ida e volta e de levar para a casa |
| 2 | Cálculo: `domain/plans.ts` | M/G | testes cobrem soma de repetidos, remover receita mantendo avulsos, reserva de estoque entre duas feiras, limite e itens sem preço |
| 3 | Telas: criar, editar e excluir feira; adicionar e remover receita e avulso; linhas, previsão e limite | G | cenário no navegador com duas feiras; telas em tema claro e escuro e em 320 px |
| 4 | Comprar e concluir: enviar para a lista, atualizar a lista, concluir com previsão guardada | M | cenário no navegador: duas feiras, compra de uma, a outra recalcula |
| 5 | Costuras: atalho "Adicionar a uma feira" na receita, resumo no Início, documentação | P | cenário no navegador e documentação atualizada |

### Fora da primeira versão (para depois)

- Mercado preferido por feira (coluna opcional, fácil de acrescentar depois).
- Compras recorrentes (repetir toda semana).
- Notificação de feira atrasada (exige envio com o app fechado).
- Dividir o total real da compra entre as feiras.

---

## 🔄 Sincronização

O aparelho guarda tudo e mantém uma fila do que falta enviar. Em cada registro vale a mudança mais recente, pelo relógio de quem mudou (horários no futuro são corrigidos pelo servidor). Duas pessoas alterando o mesmo item ao mesmo tempo: a última mudança substitui a outra por inteiro. Exclusões são marcadas, não apagadas, para chegarem a todos.

---

## 🔎 Para estudar

- **Open Food Facts:** a documentação pede identificação do app e limita consultas (15 por minuto por endereço, consultada em 28/11/2026). O navegador não permite definir essa identificação; cada produto é consultado só até ser cadastrado. Ver a cobertura de produtos brasileiros no uso real.
- **Paraíba:** o Preço da Hora usa notas fiscais, mas não foi confirmado se está no ar nem se há acesso automático permitido. A leitura do QR Code da NFC-e precisa de teste com um cupom real e de um servidor.
