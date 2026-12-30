import { Check, X } from 'lucide-react';
import { passwordRules } from '../../domain/access';

/** O que a senha precisa ter, marcado enquanto a pessoa digita. */
export function PasswordRules({ password }: { password: string }) {
  return (
    <ul
      aria-label="O que ela precisa ter"
      className="flex flex-wrap gap-x-3 gap-y-1 px-1.5 text-sm font-bold"
    >
      {passwordRules(password).map(({ id, label, ok }) => (
        <li
          key={id}
          className={`flex items-center gap-1 ${ok ? 'text-accent' : password ? 'text-berry-ink' : 'text-muted'}`}
        >
          {ok ? <Check aria-hidden size={15} /> : <X aria-hidden size={15} />}
          {label}
          <span className="sr-only">{ok ? ': ok' : ': falta'}</span>
        </li>
      ))}
    </ul>
  );
}
