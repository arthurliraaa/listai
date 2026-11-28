import type { LocationId, SectorId, Status, Unit } from './sectors';

/** Todo registro sincronizado: vale a versão com changedAt mais recente; excluir é preencher deletedAt. */
export interface Stamped {
  id: string;
  changedAt: string;
  deletedAt: string | null;
}

export interface Item extends Stamped {
  name: string;
  sector: SectorId;
  location: LocationId;
  status: Status;
  quantity: number | null;
  unit: Unit | null;
  expiresOn: string | null;
  /** Avisar quantos dias antes de vencer. null = sem alerta. */
  alertDays: number | null;
  brand: string | null;
  onList: boolean;
  checked: boolean;
}

export interface StockEvent extends Stamped {
  itemId: string;
  itemName: string;
  kind: 'used' | 'wasted';
  happenedOn: string;
}

export interface Collections {
  items: Item;
  events: StockEvent;
}
export type CollectionName = keyof Collections;
export const COLLECTIONS: readonly CollectionName[] = ['items', 'events'];
