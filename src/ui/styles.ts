// Combinações de classes do Tailwind usadas em várias telas.
const button =
  'press flex min-h-13.5 items-center justify-center rounded-full border border-transparent px-5 text-center font-extrabold';
const textButton =
  'press flex min-h-11 items-center justify-center rounded-full px-3 text-center text-sm font-extrabold';

export const styles = {
  primary: `${button} bg-fill text-on-fill`,
  danger: `${button} border-berry-ink! text-berry-ink`,
  text: `${textButton} text-accent`,
  textDanger: `${textButton} text-berry-ink`,
  round:
    'press bg-surface text-ink shadow-soft flex size-12 shrink-0 items-center justify-center rounded-full',
  roundPrimary: 'press bg-fill text-on-fill flex size-12 shrink-0 items-center justify-center rounded-full',
  card: 'bg-surface shadow-soft rounded-[28px] px-5 py-4',
  input: 'bg-surface shadow-soft min-h-12.5 w-full min-w-0 rounded-full border border-edge px-4.5 text-base',
  label: 'text-muted px-1.5 text-sm font-bold',
};

export const tones = {
  sage: 'bg-sage text-sage-ink',
  honey: 'bg-honey text-honey-ink',
  berry: 'bg-berry text-berry-ink',
};
export type Tone = keyof typeof tones;
