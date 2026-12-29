import { ChevronRight, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { styles } from '../../ui/styles';

/** Um assunto da tela Casa: título e um cartão com as linhas dele. */
export function Group({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <section aria-label={title} className="flex min-w-0 flex-col gap-2.5">
      <h2 className="px-1.5">{title}</h2>
      <div className={`${styles.card} py-1!`}>{children}</div>
      {note && <p className="text-muted px-1.5 text-sm">{note}</p>}
    </section>
  );
}

export const rowLine = 'border-line flex min-h-17 items-center gap-3 border-b py-2.5 text-sm last:border-b-0';

export function RowBody({
  Icon,
  title,
  detail,
  danger = false,
}: {
  Icon: LucideIcon;
  title: ReactNode;
  detail?: ReactNode;
  danger?: boolean;
}) {
  return (
    <>
      <span
        className={`flex size-10 shrink-0 items-center justify-center rounded-full ${
          danger ? 'bg-berry text-berry-ink' : 'bg-sage text-sage-ink'
        }`}
      >
        <Icon aria-hidden size={19} />
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <strong className={`text-base leading-snug wrap-anywhere ${danger ? 'text-berry-ink' : ''}`}>
          {title}
        </strong>
        {detail && <span className="text-muted">{detail}</span>}
      </span>
    </>
  );
}

type RowProps = {
  Icon: LucideIcon;
  title: string;
  detail?: string;
  danger?: boolean;
} & ({ to: string } | { onClick: () => void; disabled?: boolean });

/** Linha inteira que se toca: abre outra tela, um painel ou faz algo. */
export function ActionRow({ Icon, title, detail, danger, ...action }: RowProps) {
  const inside = (
    <>
      <RowBody Icon={Icon} title={title} detail={detail} danger={danger} />
      <ChevronRight aria-hidden size={18} className="text-muted -mr-1.5 shrink-0" />
    </>
  );
  const className = `${rowLine} press w-full text-left`;
  return 'to' in action ? (
    <Link to={action.to} className={className}>
      {inside}
    </Link>
  ) : (
    <button type="button" disabled={action.disabled} onClick={action.onClick} className={className}>
      {inside}
    </button>
  );
}
