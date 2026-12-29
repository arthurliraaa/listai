import { useCallback, useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { ToastContext, type ShowToast, type ToastAction } from './toastContext';

interface Toast {
  id: number;
  message: string;
  action?: ToastAction;
}

const life = (toast: Toast) => (toast.action ? 7000 : 4000);

/** Aviso curto no rodapé, com um botão opcional (por exemplo "Desfazer"). */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<Toast | null>(null);

  const show = useCallback<ShowToast>((message, action) => {
    setToast((old) => ({ id: (old?.id ?? 0) + 1, message, action }));
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), life(toast));
    return () => clearTimeout(timer);
  }, [toast]);

  return (
    <ToastContext value={show}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-[calc(var(--dock,96px)+8px)] z-20 flex justify-center px-4 lg:justify-end lg:pr-8 lg:bottom-[calc(var(--dock,0px)+24px)]"
      >
        {toast && (
          // Aviso sem botão deixa o toque passar para o que está embaixo.
          <div
            key={toast.id}
            style={{ '--life': `${life(toast)}ms` } as CSSProperties}
            className={`toast bg-ink text-bg shadow-soft flex min-h-13 max-w-120 items-center gap-2.5 rounded-full py-2 pl-5 text-sm font-bold ${
              toast.action ? 'pointer-events-auto pr-2.5' : 'pr-5'
            }`}
          >
            <span className="min-w-0 wrap-anywhere">{toast.message}</span>
            {toast.action && (
              <button
                type="button"
                className="bg-bg text-ink min-h-10 shrink-0 rounded-full px-4 font-extrabold"
                onClick={() => {
                  setToast(null);
                  toast.action?.run();
                }}
              >
                {toast.action.label}
              </button>
            )}
          </div>
        )}
      </div>
    </ToastContext>
  );
}
