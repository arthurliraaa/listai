// Dinheiro sempre em centavos inteiros; texto no formato brasileiro.
const BRL = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const MAX_CENTS = 100_000_000;

export const formatMoney = (cents: number) => BRL.format(cents / 100);

/** "4,29" para preencher um campo. */
export const priceText = (cents: number) =>
  (cents / 100).toLocaleString('pt-BR', {
    useGrouping: false,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

/** Aceita "4,29", "4.29", "R$ 4,29" e "1.234,56". Devolve null se não for um preço. */
export function parsePrice(value: string): number | null {
  let text = value.replace(/R\$|\s/g, '');
  if (text.includes(',')) text = text.replace(/\./g, '').replace(',', '.');
  if (!/^\d+(\.\d{0,2})?$/.test(text)) return null;
  const cents = Math.round(Number(text) * 100);
  return cents > 0 && cents <= MAX_CENTS ? cents : null;
}

/** Variação em porcentagem, com uma casa. */
export const percentChange = (now: number, before: number) =>
  Math.round(((now - before) / before) * 1000) / 10;

export const formatPercent = (value: number) =>
  `${Math.abs(value).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`;
