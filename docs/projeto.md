# Projeto

## Objetivo

Controlar a feira de uma casa pelo celular: o que há em casa, o que falta, quanto custou em cada mercado e o que precisa ser usado antes de estragar.

## Decisões

- Uso por todas as pessoas da casa, em Android e iPhone (PWA).
- Compras na Paraíba, em mercados físicos e lojas online.
- Três situações na despensa (Tem, Acabando, Falta). Quantidade e validade são opcionais.
- TypeScript, React, Vite, Tailwind CSS e Supabase (lista completa no README).
- Visual orgânico e minimalista, com tema claro e escuro. Desenhos das telas: <https://claude.ai/artifact/Y55xSmmYtZeUoR9Q1T3kwD>

## Fases

| Fase | Entrega | Situação |
|---|---|---|
| 1 | Casa compartilhada, despensa, setores, lista, cadastro manual, validade e desperdício | Feita; falta ligar a um Supabase real |
| 2 | Leitor de código de barras, modo mercado, mercados, preços, histórico e previsão da feira | Feita; falta testar em celulares no mercado |
| 3 | Receitas salvas, conversões de medidas e envio do que falta para a lista | Feita; falta testar com receitas da casa |
| 4 | QR Code do cupom fiscal, foto da etiqueta e gráficos | A fazer |

## Regras da fase 1

- Entra na lista o que está "Acabando" ou "Falta", além do que for adicionado à mão.
- Marcar "Falta" limpa quantidade e validade.
- Finalizar a compra devolve os itens marcados para "Tem", sem quantidade nem validade.
- "Usei" desconta uma unidade; no último, o item vai para a lista. "Estragou" registra desperdício.
- Alerta de validade é opcional, escolhido por item (padrão: 7 dias antes; pode ser desligado). "Use primeiro" e o número na barra mostram só itens com alerta ativo. Item vencido aparece marcado na despensa mesmo sem alerta.
- Os alertas aparecem apenas dentro do app. Avisar com o app fechado exige notificações enviadas por um servidor (Web Push), ainda não feito.

## Regras da fase 2

- Um **produto** é uma marca e embalagem de um tipo (o item da lista). É reconhecido pelo código de barras ou, sem código, por tipo, marca e tamanho.
- "Só anotar o preço" não mexe na despensa nem na lista. "Adicionar ao carrinho" cria o item se preciso e o marca na lista.
- Tirar do carrinho ou desmarcar na lista mantém o preço no histórico como anotado.
- Finalizar a compra guarda em casa o que está marcado ou no carrinho, com a quantidade e a validade informadas, e registra a feira.
- **Preço anterior:** de preferência o mesmo produto, depois o mesmo mercado, depois a marca preferida, e por fim o mais recente.
- **Previsão:** carrinho mais a estimativa de cada item da lista sem preço de hoje (preço anterior vezes a quantidade levada na última feira, ou 1). Itens sem preço anterior ficam de fora e são avisados; a comparação com a última feira só aparece quando nenhum ficou de fora.
- Códigos de 13 dígitos começados em 2 são de balança, valem só no mercado e não são cadastrados.
- A câmera ao vivo exige HTTPS.

## Regras da fase 3

- O ingrediente é o item da despensa com o mesmo nome (singular e plural valem igual). "Leite" e "Leite condensado" são itens diferentes.
- Situações: **Tem**; **Faltam X**; **Falta** (não está na despensa ou está marcado como falta); **Conferir** (vencido, acabando sem quantidade, ou medidas que não dá para comparar); **Não controla** (água e gelo).
- Item com situação "Tem" e sem quantidade conta como suficiente.
- Medidas: xícara 240 ml, copo 200 ml, colher de sopa 15 ml, colher de chá 5 ml. Peso a partir de volume usa uma tabela aproximada de ingredientes comuns (`src/domain/units.ts`).
- A compra sugerida usa o tamanho da embalagem do último produto registrado. Sem tamanho ou preço que sirva de base, a linha fica sem valor; quantidades em "un" não recebem valor, porque o preço pode ser de uma cartela ou de um maço.
- Enviar para a lista anota no item a receita e quanto comprar; anotações de receitas diferentes se somam no texto.
- "Fiz a receita" desconta o que dá para medir e avisa o que precisa ser conferido; dá para desfazer.
- A sugestão "Aproveite o que vence" usa os itens com alerta de validade ativo.

## Sincronização

O aparelho guarda tudo e mantém uma fila do que falta enviar. Em cada registro vale a mudança mais recente, pelo relógio de quem mudou (horários no futuro são corrigidos pelo servidor). Duas pessoas alterando o mesmo item ao mesmo tempo: a última mudança substitui a outra por inteiro. Exclusões são marcadas, não apagadas, para chegarem a todos.

## Para estudar nas próximas fases

- Open Food Facts: a documentação pede identificação do app e limita consultas (15 por minuto por endereço, consultada em 28/11/2026). O navegador não permite definir essa identificação; cada produto é consultado só até ser cadastrado. Ver a cobertura de produtos brasileiros no uso real.
- Paraíba: o Preço da Hora usa notas fiscais, mas não foi confirmado se está no ar nem se há acesso automático permitido. A leitura do QR Code da NFC-e precisa de teste com um cupom real e de um servidor.
