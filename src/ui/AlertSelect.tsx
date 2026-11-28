import { ALERT_OPTIONS, alertLabel } from '../domain/items';

/** "Avisar quantos dias antes", com a opção de não avisar. */
export function AlertSelect({
  id,
  value,
  onChange,
  className,
}: {
  id: string;
  value: number | null;
  onChange: (days: number | null) => void;
  className: string;
}) {
  // Um valor fora da lista (vindo de outra versão) continua visível em vez de virar outro.
  const known = ALERT_OPTIONS.some((o) => o.value === value);
  const options = known ? ALERT_OPTIONS : [...ALERT_OPTIONS, { value, label: alertLabel(value) }];
  return (
    <select
      id={id}
      className={className}
      value={value === null ? '' : String(value)}
      onChange={(e) => onChange(e.target.value === '' ? null : Number(e.target.value))}
    >
      {options.map((o) => (
        <option key={String(o.value)} value={o.value === null ? '' : String(o.value)}>
          {o.label}
        </option>
      ))}
    </select>
  );
}
