// Lista em texto simples, para mandar a quem não usa o app.
import { formatQuantity, groupBySector, isOnList } from './items';
import { SECTOR_NAMES, type SectorId } from './sectors';
import type { Item } from './types';

/** O que ainda falta pegar, separado por setor. */
export function listText(items: Item[], order?: SectorId[] | null): string {
  const groups = groupBySector(
    items.filter((i) => isOnList(i) && !i.checked),
    order,
  ).map((group) => {
    const lines = group.items.map((item) => {
      // Quem tem anotação de receita precisa saber quanto comprar, não o que sobrou em casa.
      const extra =
        item.listNote ?? (item.status === 'tem' ? formatQuantity(item.quantity, item.unit) : null);
      return `- ${item.name}${extra ? ` (${extra})` : ''}`;
    });
    return [SECTOR_NAMES[group.sector], ...lines].join('\n');
  });
  return ['Lista de compras', ...groups].join('\n\n');
}
