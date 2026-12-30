// O que é contado para saber quais ferramentas são usadas. Só o nome da ferramenta, nunca o conteúdo.
export interface UsageEvent {
  id: string;
  name: string;
  kind: 'screen' | 'action';
}

export const EVENTS = [
  { id: 'inicio', name: 'Início', kind: 'screen' },
  { id: 'despensa', name: 'Despensa', kind: 'screen' },
  { id: 'item', name: 'Detalhe do item', kind: 'screen' },
  { id: 'lista', name: 'Lista de compras', kind: 'screen' },
  { id: 'feiras', name: 'Feiras planejadas', kind: 'screen' },
  { id: 'mercado', name: 'Modo mercado', kind: 'screen' },
  { id: 'carrinho', name: 'Carrinho', kind: 'screen' },
  { id: 'precos', name: 'Preços e mercados', kind: 'screen' },
  { id: 'gastos', name: 'Gastos', kind: 'screen' },
  { id: 'desperdicio', name: 'Desperdício', kind: 'screen' },
  { id: 'receitas', name: 'Receitas', kind: 'screen' },
  { id: 'comer', name: 'O que tem pra comer?', kind: 'screen' },
  { id: 'cardapio', name: 'Cardápio da semana', kind: 'screen' },
  { id: 'casa', name: 'Casa e ajustes', kind: 'screen' },
  { id: 'adicionou', name: 'Adicionou item', kind: 'action' },
  { id: 'colou_lista', name: 'Adicionou vários de uma vez', kind: 'action' },
  { id: 'mudou_situacao', name: 'Mudou a situação', kind: 'action' },
  { id: 'usou', name: 'Registrou que usou', kind: 'action' },
  { id: 'estragou', name: 'Registrou desperdício', kind: 'action' },
  { id: 'compartilhou', name: 'Compartilhou a lista', kind: 'action' },
  { id: 'reposicao', name: 'Aceitou sugestão de reposição', kind: 'action' },
  { id: 'leu_codigo', name: 'Leu código de barras', kind: 'action' },
  { id: 'foto_etiqueta', name: 'Leu preço por foto', kind: 'action' },
  { id: 'anotou_preco', name: 'Registrou preço', kind: 'action' },
  { id: 'finalizou', name: 'Finalizou compra', kind: 'action' },
  { id: 'criou_feira', name: 'Planejou feira', kind: 'action' },
  { id: 'salvou_receita', name: 'Salvou receita', kind: 'action' },
  { id: 'colou_receita', name: 'Colou receita pronta', kind: 'action' },
  { id: 'fez_receita', name: 'Fez receita', kind: 'action' },
  { id: 'convidou', name: 'Convidou alguém', kind: 'action' },
] as const satisfies readonly UsageEvent[];
export type EventId = (typeof EVENTS)[number]['id'];

const SCREENS: [RegExp, EventId][] = [
  [/^\/$/, 'inicio'],
  [/^\/despensa$/, 'despensa'],
  [/^\/(item|editar)\/|^\/novo$/, 'item'],
  [/^\/lista\/feiras/, 'feiras'],
  [/^\/lista$/, 'lista'],
  [/^\/mercado(\/|$)/, 'mercado'],
  [/^\/carrinho$/, 'carrinho'],
  [/^\/(precos|anotar|mercados)$/, 'precos'],
  [/^\/gastos$/, 'gastos'],
  [/^\/desperdicio$/, 'desperdicio'],
  [/^\/receitas(\/|$)/, 'receitas'],
  [/^\/comer$/, 'comer'],
  [/^\/cardapio$/, 'cardapio'],
  [/^\/casa(\/|$)/, 'casa'],
];

export const screenEvent = (path: string): EventId | null =>
  SCREENS.find(([re]) => re.test(path))?.[1] ?? null;

/** Totais que o servidor devolve a quem administra. */
export interface Metrics {
  accounts: number;
  newAccounts: number;
  houses: number;
  sharedHouses: number;
  active: number;
  tools: { event: string; times: number; people: number }[];
  steps: { house: number; item: number; purchase: number };
}
