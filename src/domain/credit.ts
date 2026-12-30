// Quem pôs o item na lista e quem o pegou, para duas pessoas não comprarem a mesma coisa.
import { isOnList } from './items';
import type { Item } from './types';

export function signItems(items: Item[], previous: (id: string) => Item | null, who: string | null): Item[] {
  return items.map((item) => {
    const old = previous(item.id);
    if (!isOnList(item)) return { ...item, addedBy: null, pickedBy: null };
    return {
      ...item,
      addedBy: old && isOnList(old) ? old.addedBy : who,
      pickedBy: !item.checked ? null : old?.checked ? old.pickedBy : who,
    };
  });
}
