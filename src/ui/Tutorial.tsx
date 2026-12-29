import { Check, ScanBarcode } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router';
import type { ArtName } from '../domain/catalog';
import { formatMoney } from '../domain/money';
import { STATUS_IDS, STATUS_NAMES, type Status } from '../domain/sectors';
import { Art, Blob } from './Art';
import { STATUS_TONE, Tag } from './parts';
import { styles } from './styles';
import { plural } from './syncText';

/** Alimentos de exemplo. Nada daqui é salvo. */
const FOODS = [
  { name: 'Arroz', art: 'saco', size: '5 kg', cents: 2790 },
  { name: 'Leite', art: 'leite', size: '1 L', cents: 549 },
  { name: 'Café', art: 'cafe', size: '500 g', cents: 1890 },
] as const satisfies readonly { name: string; art: ArtName; size: string; cents: number }[];
type Food = (typeof FOODS)[number]['name'];

const START: Record<Food, Status> = { Arroz: 'tem', Leite: 'tem', Café: 'falta' };

const box = 'bg-surface shadow-soft rounded-[28px] px-4 py-2';
const line = 'border-line flex min-h-14 items-center gap-3 border-b last:border-b-0';

/** Primeiro uso: quatro passos em que a pessoa toca e vê o que acontece. */
export function Tutorial({ canInvite, onClose }: { canInvite: boolean; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [status, setStatus] = useState(START);
  const [touched, setTouched] = useState(false);
  const [picked, setPicked] = useState<readonly Food[]>([]);
  const [scanned, setScanned] = useState(0);

  useEffect(() => dialog.current?.showModal(), []);
  // Quem usa leitor de tela ouve o título do passo novo.
  useEffect(() => heading.current?.focus(), [step]);

  const buying = FOODS.filter((f) => status[f.name] !== 'tem');
  const cart = FOODS.slice(0, scanned);
  const total = cart.reduce((sum, f) => sum + f.cents, 0);

  const steps: { title: string; text: string; demo: ReactNode; hint: string }[] = [
    {
      title: 'Diga o que tem em casa',
      text: 'Na despensa, cada alimento mostra se tem, se está acabando ou se falta.',
      demo: (
        <div className="grid grid-cols-3 gap-2.5">
          {FOODS.map((f) => (
            <button
              key={f.name}
              type="button"
              aria-label={`${f.name}: ${STATUS_NAMES[status[f.name]]}. Mudar`}
              onClick={() => {
                setTouched(true);
                setStatus({
                  ...status,
                  [f.name]: STATUS_IDS[(STATUS_IDS.indexOf(status[f.name]) + 1) % STATUS_IDS.length]!,
                });
              }}
              className={`${styles.card} press flex flex-col items-center gap-2 px-1.5! text-sm`}
            >
              <Blob name={f.art} size={44} />
              <strong>{f.name}</strong>
              <Tag tone={STATUS_TONE[status[f.name]]}>{STATUS_NAMES[status[f.name]]}</Tag>
            </button>
          ))}
        </div>
      ),
      hint: touched ? 'Isso! Agora veja a lista.' : 'Experimente: toque no leite.',
    },
    {
      title: 'A lista se monta sozinha',
      text: 'O que está acabando ou faltando entra na lista de compras. No mercado, marque o que já pegou.',
      demo: buying.length ? (
        <ul className={box}>
          {buying.map((f) => (
            <li key={f.name} className={line}>
              <label className="flex min-h-11 flex-1 items-center gap-3">
                <input
                  type="checkbox"
                  className="check size-7"
                  aria-label={`Peguei: ${f.name}`}
                  checked={picked.includes(f.name)}
                  onChange={(e) =>
                    setPicked(e.target.checked ? [...picked, f.name] : picked.filter((n) => n !== f.name))
                  }
                />
                <Art name={f.art} size={30} />
                <strong className={`flex-1 ${picked.includes(f.name) ? 'text-muted line-through' : ''}`}>
                  {f.name}
                </strong>
                <Tag tone={STATUS_TONE[status[f.name]]}>{STATUS_NAMES[status[f.name]]}</Tag>
              </label>
            </li>
          ))}
        </ul>
      ) : (
        <p className={`${styles.card} text-muted`}>Nada para comprar: está tudo em casa.</p>
      ),
      hint: !buying.length
        ? 'Volte e marque algo como "Falta" para ver.'
        : picked.length
          ? 'Pronto: esse já está no carrinho.'
          : 'Experimente: marque um item.',
    },
    {
      title: 'Saiba o total antes do caixa',
      text: 'Escaneie o código de barras, diga o preço e acompanhe quanto já deu o carrinho.',
      demo: (
        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            disabled={scanned === FOODS.length}
            onClick={() => setScanned(scanned + 1)}
            className={`${styles.primary} gap-2.5 disabled:cursor-default!`}
          >
            {scanned === FOODS.length ? (
              <Check aria-hidden size={21} />
            ) : (
              <ScanBarcode aria-hidden size={21} />
            )}
            {scanned === FOODS.length ? 'Tudo no carrinho' : 'Escanear'}
          </button>
          <div className={box}>
            {cart.map((f) => (
              <div key={f.name} className={`${line} arrive`}>
                <Art name={f.art} size={30} />
                <span className="flex-1">
                  <strong>{f.name}</strong> <span className="text-muted text-sm">{f.size}</span>
                </span>
                {formatMoney(f.cents)}
              </div>
            ))}
            <p role="status" className="flex min-h-14 items-center justify-between gap-3">
              <span className="text-muted text-sm">
                {scanned ? plural(scanned, 'item no carrinho', 'itens no carrinho') : 'Carrinho vazio'}
              </span>
              <strong className="font-display text-2xl font-medium">{formatMoney(total)}</strong>
            </p>
          </div>
        </div>
      ),
      hint: scanned ? 'O preço fica guardado para comparar na próxima.' : 'Experimente: toque em Escanear.',
    },
    {
      title: 'Cuidem da casa juntos',
      text: 'Quem mora com você vê a mesma despensa e a mesma lista. O que um muda aparece para todos.',
      demo: (
        <div className={box}>
          {[
            { who: 'V', text: 'Você marcou Leite como acabando' },
            { who: 'A', text: 'Ana já colocou no carrinho' },
          ].map(({ who, text }) => (
            <div key={who} className={line}>
              <span
                aria-hidden
                className="bg-sage text-sage-ink flex size-10 shrink-0 items-center justify-center rounded-full font-extrabold"
              >
                {who}
              </span>
              <span className="flex-1">{text}</span>
              <Art name="leite" size={30} />
            </div>
          ))}
        </div>
      ),
      hint: 'Sem internet também funciona: as mudanças são enviadas quando ela volta.',
    },
  ];
  const { title, text, demo, hint } = steps[step]!;
  const last = step === steps.length - 1;

  return (
    <dialog
      ref={dialog}
      aria-label="Como usar o Listaí"
      onClose={onClose}
      className="sheet bg-bg text-ink m-auto mb-0 max-h-[94dvh] w-full max-w-130 overflow-y-auto rounded-t-[32px] p-0 backdrop:bg-black/45 lg:mb-auto lg:rounded-[32px]"
    >
      <div className="flex min-h-[min(41rem,94dvh)] flex-col gap-3 px-5.5 pt-4">
        <div className="flex min-h-11 items-center justify-between gap-3">
          <span className="flex items-center gap-1.5">
            <span className="sr-only">
              Passo {step + 1} de {steps.length}
            </span>
            {steps.map((s, i) => (
              <span
                key={s.title}
                aria-hidden
                className={`h-2 rounded-full motion-safe:transition-[width] ${i === step ? 'bg-fill w-7' : 'bg-edge/45 w-2'}`}
              />
            ))}
          </span>
          {!last && (
            <button type="button" className={`${styles.text} -mr-3`} onClick={onClose}>
              Pular
            </button>
          )}
        </div>
        <div key={step} className="stagger flex flex-1 flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <h2 ref={heading} tabIndex={-1} className="text-3xl! outline-none">
              {title}
            </h2>
            <p className="text-muted">{text}</p>
          </div>
          <div className="my-auto flex flex-col gap-4">
            {demo}
            <p role="status" className="text-accent text-center text-sm font-bold">
              {hint}
            </p>
          </div>
        </div>
        <div className="bg-bg sticky bottom-0 flex flex-col gap-1 pt-1 pb-[calc(env(safe-area-inset-bottom,0px)+18px)]">
          {last && canInvite && (
            <button
              type="button"
              className={styles.text}
              onClick={() => {
                onClose();
                void navigate('/casa');
              }}
            >
              Convidar alguém agora
            </button>
          )}
          <div className="flex gap-2.5">
            {step > 0 && (
              <button type="button" className={`${styles.text} px-5!`} onClick={() => setStep(step - 1)}>
                Voltar
              </button>
            )}
            <button
              type="button"
              className={`${styles.primary} flex-1`}
              onClick={() => (last ? onClose() : setStep(step + 1))}
            >
              {last ? 'Começar' : 'Continuar'}
            </button>
          </div>
        </div>
      </div>
    </dialog>
  );
}
