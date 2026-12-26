// Temperaturas de forno em Fahrenheit, mostradas também em Celsius. O texto salvo nunca é alterado.

/** Do forno: de 5 em 5 °C a partir de 100 °C (350 °F vira 175 °C); abaixo disso, inteiro. */
export function toCelsius(fahrenheit: number): number {
  const celsius = ((fahrenheit - 32) * 5) / 9;
  return celsius >= 100 ? Math.round(celsius / 5) * 5 : Math.round(celsius);
}

// 350°F, 350 °F, 350º F, 350 degrees F, 350 degrees Fahrenheit, 350F e faixas como 350-375°F.
// "350 F" solto não conta: a letra F sozinha aparece em muito texto que não é temperatura.
const FAHRENHEIT = new RegExp(
  String.raw`(\d{1,3})(?:\s*[-–]\s*(\d{1,3}))?(?:\s*[°º˚]\s*|\s+degrees?\s+|(?=F\b))(?:F\b|Fahrenheit\b)`,
  'g',
);
// Já tem o valor em Celsius logo depois: "350°F (175°C)".
const ALREADY = /^\s*[([]?\s*(?:≈|~|about|approx\.?|cerca de)?\s*\d+(?:\s*[-–]\s*\d+)?\s*[°º˚]?\s*C\b/i;

/** Acrescenta "(≈ 175 °C)" depois de cada temperatura em °F. Devolve o texto novo e quantas foram convertidas. */
export function annotateTemperatures(text: string): { text: string; count: number } {
  let count = 0;
  const result = text.replace(FAHRENHEIT, (match, from: string, to: string | undefined, offset: number) => {
    if (ALREADY.test(text.slice(offset + match.length))) return match;
    // Sem o símbolo de grau, só vale de 100 para cima (350F): "2F" pode ser qualquer outra coisa.
    if (!/[°º˚]|degree/i.test(match) && Number(from) < 100) return match;
    count++;
    const a = toCelsius(Number(from));
    const value = to ? `${a}–${toCelsius(Number(to))}` : String(a);
    return `${match} (≈ ${value} °C)`;
  });
  return { text: result, count };
}
