// Setores na ordem em que costumam aparecer no mercado; a lista de compras segue esta ordem.
export const SECTOR_IDS = [
  'hortifruti',
  'acougue',
  'frios',
  'padaria',
  'congelados',
  'mercearia',
  'molhos',
  'matinais',
  'doces',
  'bebidas',
  'limpeza',
  'higiene',
  'bebe',
  'pet',
  'utilidades',
] as const;
export type SectorId = (typeof SECTOR_IDS)[number];

export const SECTOR_NAMES: Record<SectorId, string> = {
  hortifruti: 'Hortifrúti',
  acougue: 'Açougue e peixaria',
  frios: 'Frios e laticínios',
  padaria: 'Padaria',
  congelados: 'Congelados',
  mercearia: 'Mercearia',
  molhos: 'Molhos e temperos',
  matinais: 'Matinais',
  doces: 'Doces e biscoitos',
  bebidas: 'Bebidas',
  limpeza: 'Limpeza',
  higiene: 'Higiene',
  bebe: 'Bebê',
  pet: 'Pet',
  utilidades: 'Utilidades',
};

/** O que veio salvo ou do servidor: só setores conhecidos, sem repetir. */
export function cleanSectorOrder(order: unknown): SectorId[] | null {
  if (!Array.isArray(order)) return null;
  const known = [...new Set(order)].filter((id): id is SectorId => SECTOR_IDS.includes(id as SectorId));
  return known.length ? known : null;
}

/** Todos os setores na ordem de um mercado; os que ela não cita vão para o fim. */
export function sectorOrder(order: readonly string[] | null | undefined): SectorId[] {
  return [...new Set([...(cleanSectorOrder(order) ?? []), ...SECTOR_IDS])];
}

export const LOCATION_IDS = ['armario', 'geladeira', 'freezer', 'fruteira', 'area', 'banheiro'] as const;
export type LocationId = (typeof LOCATION_IDS)[number];

export const LOCATION_NAMES: Record<LocationId, string> = {
  armario: 'Armário',
  geladeira: 'Geladeira',
  freezer: 'Freezer',
  fruteira: 'Fruteira',
  area: 'Área de serviço',
  banheiro: 'Banheiro',
};

export const STATUS_IDS = ['tem', 'acabando', 'falta'] as const;
export type Status = (typeof STATUS_IDS)[number];

export const STATUS_NAMES: Record<Status, string> = { tem: 'Tem', acabando: 'Acabando', falta: 'Falta' };

export const UNITS = [
  'un',
  'kg',
  'g',
  'L',
  'ml',
  'pacote',
  'caixa',
  'lata',
  'pote',
  'garrafa',
  'sachê',
  'rolo',
] as const;
export type Unit = (typeof UNITS)[number];
