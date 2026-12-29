// Datas de validade são "dias de calendário" (AAAA-MM-DD), sem hora e sem fuso.
const WEEKDAYS = [
  'Domingo',
  'Segunda-feira',
  'Terça-feira',
  'Quarta-feira',
  'Quinta-feira',
  'Sexta-feira',
  'Sábado',
];
const MONTHS = [
  'janeiro',
  'fevereiro',
  'março',
  'abril',
  'maio',
  'junho',
  'julho',
  'agosto',
  'setembro',
  'outubro',
  'novembro',
  'dezembro',
];
const pad = (n: number) => String(n).padStart(2, '0');

/** Dia de hoje no relógio do aparelho. */
export function isoDate(date = new Date()): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function toUTC(iso: string): number {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return NaN;
  const time = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return new Date(time).toISOString().slice(0, 10) === iso ? time : NaN;
}

export const isValidDate = (iso: string) => !Number.isNaN(toUTC(iso));
export const daysBetween = (from: string, to: string) => Math.round((toUTC(to) - toUTC(from)) / 86_400_000);
/** O mesmo dia, `days` dias depois. */
export const addDays = (iso: string, days: number) =>
  new Date(toUTC(iso) + days * 86_400_000).toISOString().slice(0, 10);
export const shortDate = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
export const longDate = (date = new Date()) =>
  `${WEEKDAYS[date.getDay()]}, ${date.getDate()} de ${MONTHS[date.getMonth()]}`;
/** "sáb., 02/01" */
export const weekdayDate = (iso: string) =>
  `${WEEKDAYS[new Date(toUTC(iso)).getUTCDay()]!.slice(0, 3).toLowerCase()}., ${shortDate(iso)}`;
/** O mês (AAAA-MM) de `back` meses atrás. */
export const monthBefore = (today: string, back: number) =>
  new Date(Date.UTC(Number(today.slice(0, 4)), Number(today.slice(5, 7)) - 1 - back, 1))
    .toISOString()
    .slice(0, 7);
export const monthName = (iso: string) => MONTHS[Number(iso.slice(5, 7)) - 1];

export function greeting(hour: number): string {
  if (hour >= 5 && hour < 12) return 'Bom dia';
  if (hour >= 12 && hour < 18) return 'Boa tarde';
  return 'Boa noite';
}
