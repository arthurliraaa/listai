/** Tempo mínimo na tela, contado desde a abertura da página, para a cestinha ser vista. */
const SHOW_MS = 1500;

/** Tira a tela de abertura de `index.html` quando o app está pronto. */
export function closeOpening() {
  const screen = document.getElementById('abertura');
  if (!screen) return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return screen.remove();
  setTimeout(
    () => {
      screen.classList.add('saindo');
      setTimeout(() => screen.remove(), 350);
    },
    Math.max(0, SHOW_MS - performance.now()),
  );
}
