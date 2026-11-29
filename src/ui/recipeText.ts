// Textos das linhas de uma receita, usados na lista e no detalhe.
import type { Line } from '../domain/recipes';
import { equivalence, formatAmount, formatMeasure } from '../domain/units';
import type { Tone } from './styles';

/** "pede 500 g · em casa 200 g" ou "2 colheres de sopa (30 ml)" */
export function lineDetail(line: Line): string {
  const asked = line.parts
    .map((p) => {
      const extra = equivalence(p.quantity, p.unit, line.name);
      return `${formatMeasure(p.quantity, p.unit)}${extra ? ` (${extra})` : ''}`;
    })
    .join(' + ');
  const item = line.item;
  const atHome =
    item && item.status !== 'falta' && item.quantity !== null && line.state !== 'free'
      ? `em casa ${formatMeasure(item.quantity, item.unit)}`
      : '';
  const wanted = line.parts.every((p) => p.quantity === null) ? 'a gosto' : `pede ${asked}`;
  return [wanted, atHome, line.reason].filter(Boolean).join(' · ');
}

export function lineTag(line: Line): { text: string; tone: Tone | null } {
  if (line.state === 'have') return { text: 'Tem', tone: 'sage' };
  if (line.state === 'check') return { text: 'Conferir', tone: 'honey' };
  if (line.state === 'free') return { text: 'Não controla', tone: null };
  if (line.state === 'missing') return { text: 'Falta', tone: 'berry' };
  return { text: `Faltam ${formatAmount(line.short!)}`, tone: 'berry' };
}
