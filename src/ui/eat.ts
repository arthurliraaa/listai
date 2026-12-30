import { whatToEat } from '../domain/eat';
import { IDEAS } from '../domain/ideas';
import { usePantry } from './recipes';
import { useSession } from './session';

/** Os pratos possíveis agora, com as receitas da casa e as ideias do app. */
export const useDishes = () => whatToEat(useSession().store.all('recipes'), IDEAS, usePantry());
