import { Link } from 'react-router';
import { formatMoney } from '../domain/money';
import { useForecast } from './ForecastCard';
import { plural } from './syncText';

/** Rodapé do modo mercado: total do carrinho e previsão, sempre à vista. */
export function CartBar() {
  const { inCart, inCartCount, total } = useForecast();
  return (
    <div className="px-5.5 pt-1.5 pb-[calc(env(safe-area-inset-bottom,0px)+14px)] lg:pb-6">
      <Link
        to="/carrinho"
        aria-label="Ver carrinho e previsão"
        className="bg-fill text-on-fill flex items-center justify-between gap-3 rounded-3xl px-5 py-2.5"
      >
        <span className="flex flex-col">
          <span className="text-sm font-semibold">
            No carrinho, {plural(inCartCount, 'produto', 'produtos')}
          </span>
          <span className="font-display text-2xl">{formatMoney(inCart)}</span>
        </span>
        <span className="flex flex-col items-end">
          <span className="text-sm font-semibold">Previsão da feira</span>
          {/* Sem nenhum preço conhecido não há o que prever. */}
          <span className="font-display text-2xl">{total ? formatMoney(total) : '—'}</span>
        </span>
      </Link>
    </div>
  );
}
