import '@fontsource-variable/fraunces';
import '@fontsource-variable/manrope';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { newId } from './data/id';
import { captureInvite } from './data/invite';
import { createRemote } from './data/remote';
import { createSession } from './data/session';
import './index.css';
import { applyTheme, watchSystemTheme } from './ui/theme';

applyTheme();
watchSystemTheme();
captureInvite();

// Sem as variáveis de ambiente o app funciona só no aparelho (veja .env.example).
const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
// Para testar sem servidor mesmo configurado: localStorage.setItem('feira.backend', 'local').
// Na versão publicada isso não vale: o login é obrigatório.
const localOnly = import.meta.env.MODE !== 'production' && localStorage.getItem('feira.backend') === 'local';
const useCloud = url && key && !localOnly;

const session = createSession({
  storage: localStorage,
  remote: useCloud ? createRemote(url, key) : null,
  newId,
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App session={session} />
  </StrictMode>,
);
