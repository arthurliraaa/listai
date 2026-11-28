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
| 2 | Leitor de código de barras, modo mercado, mercados, preços, histórico e previsão da feira | A fazer |
| 3 | Receitas salvas, conversões de medidas e envio do que falta para a lista | A fazer |
| 4 | QR Code do cupom fiscal, foto da etiqueta e gráficos | A fazer |

## Regras da fase 1

- Entra na lista o que está "Acabando" ou "Falta", além do que for adicionado à mão.
- Marcar "Falta" limpa quantidade e validade.
- Finalizar a compra devolve os itens marcados para "Tem", sem quantidade nem validade.
- "Usei" desconta uma unidade; no último, o item vai para a lista. "Estragou" registra desperdício.
- Alerta de validade é opcional, escolhido por item (padrão: 7 dias antes; pode ser desligado). "Use primeiro" e o número na barra mostram só itens com alerta ativo. Item vencido aparece marcado na despensa mesmo sem alerta.
- Os alertas aparecem apenas dentro do app. Avisar com o app fechado exige notificações enviadas por um servidor (Web Push), ainda não feito.

## Sincronização

O aparelho guarda tudo e mantém uma fila do que falta enviar. Em cada registro vale a mudança mais recente, pelo relógio de quem mudou (horários no futuro são corrigidos pelo servidor). Duas pessoas alterando o mesmo item ao mesmo tempo: a última mudança substitui a outra por inteiro. Exclusões são marcadas, não apagadas, para chegarem a todos.

## Para estudar nas próximas fases

- Leitor no iPhone: o Safari não oferece o leitor nativo por padrão; usar ZXing.
- Produtos: cadastro local e Open Food Facts.
- Paraíba: o Preço da Hora usa notas fiscais, mas não foi confirmado se está no ar nem se há acesso automático permitido. A leitura do QR Code da NFC-e precisa de teste com um cupom real e de um servidor.
