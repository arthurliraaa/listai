import { useLayoutEffect, useRef } from 'react';

/** A pessoa pediu menos movimento no aparelho. */
export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

let last: { x: number; y: number; view: number } | null = null;

/** Fundo do item aberto no menu. Ao mudar de tela, desliza de onde estava até o novo item. */
export function Mark({ className }: { className: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const { x, y } = ref.current!.getBoundingClientRect();
    const from = last;
    last = { x, y, view: innerWidth };
    if (!from || from.view !== innerWidth || (from.x === x && from.y === y) || calm()) return;
    ref.current!.animate(
      [{ transform: `translate(${from.x - x}px, ${from.y - y}px)` }, { transform: 'none' }],
      { duration: 380, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
    );
  }, []);
  return <span ref={ref} aria-hidden className={`bg-sage absolute -z-10 rounded-full ${className}`} />;
}
