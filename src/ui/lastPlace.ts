// O modo mercado tem várias telas que se alternam. Fechá-lo leva para onde a pessoa estava antes dele.
const MARKET = /^\/(mercado|carrinho)(\/|$)/;
let place = '/';

export function rememberPlace(path: string, search: string) {
  if (!MARKET.test(path)) place = path + search;
}
export const lastPlace = () => place;
