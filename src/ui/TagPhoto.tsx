import { useState, type ChangeEvent } from 'react';
import { Camera } from 'lucide-react';
import { readTag } from '../data/readTag';
import { formatMoney } from '../domain/money';
import { tagPrices, type TagPrice } from '../domain/priceTag';
import { useSession } from './session';

const button =
  'border-accent text-accent flex min-h-11 items-center justify-center gap-2 rounded-full border px-4 text-sm font-extrabold';

/** Fotografar a etiqueta da prateleira em vez de digitar o preço. */
export function TagPhoto({ onPick }: { onPick: (price: TagPrice) => void }) {
  const session = useSession();
  const [state, setState] = useState<'idle' | 'reading' | 'done' | 'failed'>('idle');
  const [found, setFound] = useState<TagPrice[]>([]);

  async function read(event: ChangeEvent<HTMLInputElement>) {
    const photo = event.target.files?.[0];
    event.target.value = '';
    if (!photo) return;
    setState('reading');
    setFound([]);
    try {
      const prices = tagPrices(await readTag(photo)).slice(0, 3);
      setFound(prices);
      setState('done');
      session.track('foto_etiqueta');
      if (prices[0]) onPick(prices[0]);
    } catch {
      setState('failed');
    }
  }

  const reading = state === 'reading';
  return (
    <div className="flex flex-col gap-2" data-testid="tag-photo">
      <label className={`${button} focus-within:outline-2 ${reading ? 'opacity-60' : 'cursor-pointer'}`}>
        <Camera aria-hidden size={18} />
        {reading ? 'Lendo a etiqueta…' : 'Ler o preço por foto'}
        <input
          type="file"
          accept="image/*"
          capture="environment"
          className="sr-only"
          disabled={reading}
          onChange={read}
        />
      </label>
      <p role="status" className="text-muted text-center text-sm">
        {state === 'failed'
          ? 'Não consegui ler a foto. Na primeira vez é preciso internet.'
          : state !== 'done'
            ? 'A foto não sai do celular.'
            : found[0]
              ? `Li ${formatMoney(found[0].cents)}. Confira antes de salvar.`
              : 'Não achei o preço. Digite ou tire outra foto, mais perto.'}
      </p>
      {found.length > 1 && (
        <div className="flex flex-wrap items-center justify-center gap-2">
          <span className="text-sm font-bold">Na foto também:</span>
          {found.map((price) => (
            <button key={price.cents} type="button" className={button} onClick={() => onPick(price)}>
              {formatMoney(price.cents)}
              {price.per === 'kg' && ' o kg'}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
