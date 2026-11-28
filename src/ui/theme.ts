// Tema: segue o celular ("auto") ou o que a pessoa escolheu.
const KEY = 'feira.tema';
export const THEMES = [
  { id: 'auto', name: 'Automático' },
  { id: 'claro', name: 'Claro' },
  { id: 'escuro', name: 'Escuro' },
] as const;
export type Theme = (typeof THEMES)[number]['id'];

export function getTheme(): Theme {
  return THEMES.find((t) => t.id === localStorage.getItem(KEY))?.id ?? 'auto';
}

const dark = () => matchMedia('(prefers-color-scheme: dark)');

export function applyTheme() {
  const theme = getTheme();
  const root = document.documentElement;
  if (theme === 'auto') delete root.dataset.theme;
  else root.dataset.theme = theme;
  const isDark = theme === 'escuro' || (theme === 'auto' && dark().matches);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', isDark ? '#121814' : '#F1F2EA');
}

export function setTheme(theme: Theme) {
  localStorage.setItem(KEY, theme);
  applyTheme();
}

export function watchSystemTheme() {
  dark().addEventListener('change', applyTheme);
}
