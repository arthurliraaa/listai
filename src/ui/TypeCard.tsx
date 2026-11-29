import { artFor, guess } from '../domain/catalog';
import { Art } from './Art';
import { styles } from './styles';

/** O item (ou produto) escolhido, com o botão de trocar. */
export function TypeCard({
  name,
  detail,
  action,
  onAction,
}: {
  name: string;
  detail?: string;
  action: string;
  onAction: () => void;
}) {
  return (
    <div className="bg-surface shadow-soft flex items-center gap-3 rounded-[32px] py-2 pr-2.5 pl-4">
      <Art name={artFor({ name, sector: guess(name)?.sector ?? 'mercearia' })} size={44} />
      <span className="flex min-w-0 flex-1 flex-col wrap-anywhere">
        <strong>{name}</strong>
        {detail && <span className="text-muted text-xs">{detail}</span>}
      </span>
      <button type="button" className={`${styles.text} shrink-0`} onClick={onAction}>
        {action}
      </button>
    </div>
  );
}
