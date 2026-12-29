import { useEffect, useRef, type ReactNode } from 'react';
import { styles } from './styles';

/** Painel que sobe por cima da tela. Fecha com Esc, "Cancelar" ou um toque fora. */
export function Sheet({
  title,
  close: closeLabel = 'Cancelar',
  onClose,
  children,
}: {
  title: string;
  /** Texto do botão de fechar, para painéis em que não há o que cancelar. */
  close?: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => ref.current?.showModal(), []);
  // Desce antes de sair. Sem animação (pouco movimento), fecha na hora.
  async function close() {
    const dialog = ref.current!;
    if (dialog.dataset.closing) return;
    dialog.dataset.closing = 'sim';
    await Promise.allSettled(dialog.getAnimations().map((a) => a.finished));
    if (ref.current) onClose();
  }
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onClose={onClose}
      onCancel={(e) => {
        if (e.target !== ref.current) return;
        e.preventDefault();
        void close();
      }}
      onClick={(e) => e.target === ref.current && void close()}
      className="sheet bg-bg text-ink m-auto mb-0 max-h-[88dvh] w-full max-w-130 overflow-y-auto rounded-t-[32px] p-0 lg:mb-auto lg:rounded-[32px] backdrop:bg-black/45"
    >
      <div className="flex flex-col gap-3.5 px-5.5 pt-5 pb-[calc(env(safe-area-inset-bottom,0px)+12px)]">
        <h2>{title}</h2>
        {children}
        <button type="button" className={styles.text} onClick={() => void close()}>
          {closeLabel}
        </button>
      </div>
    </dialog>
  );
}
