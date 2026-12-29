import { useCallback } from 'react';
import { useNavigate } from 'react-router';

/**
 * Sai de um formulário depois de salvar. `back`: a tela de destino é a anterior; volta para ela em vez de
 * abrir outra igual, senão "Voltar" precisaria de dois toques.
 */
export function useLeave() {
  const navigate = useNavigate();
  return useCallback(
    (to: string, back: boolean) => {
      const state = window.history.state as { idx?: number } | null;
      if (back && (state?.idx ?? 0) > 0) void navigate(-1);
      else void navigate(to, { replace: true });
    },
    [navigate],
  );
}
