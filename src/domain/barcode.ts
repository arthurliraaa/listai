// Códigos de barras de produtos (EAN-8, UPC-A, EAN-13 e GTIN-14).

/** Confere o dígito verificador. */
function hasValidDigit(code: string) {
  const digits = [...code].map(Number);
  const check = digits.pop()!;
  const sum = digits.reverse().reduce((total, d, i) => total + d * (i % 2 === 0 ? 3 : 1), 0);
  return (10 - (sum % 10)) % 10 === check;
}

/** Devolve o código padronizado, ou null se foi lido ou digitado errado. */
export function normalizeBarcode(value: string): string | null {
  const code = value.replace(/\s/g, '');
  if (!/^(\d{8}|\d{12,14})$/.test(code) || !hasValidDigit(code)) return null;
  // UPC-A (12) é o mesmo produto que o EAN-13 com zero à esquerda.
  return code.length === 12 ? `0${code}` : code;
}

/**
 * Códigos que começam com 2 são criados pelo próprio mercado (itens pesados na balança):
 * mudam a cada pesagem e não identificam um produto.
 */
export const isStoreCode = (code: string) => code.length === 13 && code.startsWith('2');
