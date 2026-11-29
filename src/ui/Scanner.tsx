import { Camera } from 'lucide-react';
import { useEffect, useEffectEvent, useRef, useState, useSyncExternalStore, type FormEvent } from 'react';
import { normalizeBarcode } from '../domain/barcode';
import { loadDetector } from './detector';
import { styles } from './styles';

const NOT_FOUND = 'Não achei um código nesta foto. Chegue mais perto, com boa luz.';
const UNAVAILABLE = 'O leitor não carregou. Digite o código.';

function cameraProblem(error: unknown) {
  const name = (error as Error).name;
  if (name === 'NotAllowedError') return 'Câmera sem permissão. Libere nas configurações do navegador.';
  if (name === 'NotFoundError' || name === 'OverconstrainedError') return 'Nenhuma câmera encontrada.';
  return 'Não foi possível abrir a câmera.';
}

const watchVisibility = (fn: () => void) => {
  document.addEventListener('visibilitychange', fn);
  return () => document.removeEventListener('visibilitychange', fn);
};

/** Quantas imagens sem o código anterior bastam para ele poder ser lido de novo (cerca de 1 segundo). */
const GONE_AFTER = 5;

/** Lê um código pela câmera ao vivo, por uma foto ou digitado. */
export function Scanner({
  onCode,
  skip = '',
}: {
  onCode: (code: string) => void;
  /** Código recém-registrado: a câmera só o lê de novo depois que ele sair da imagem. */
  skip?: string;
}) {
  const video = useRef<HTMLVideoElement>(null);
  // Com o app em segundo plano a câmera é desligada.
  const visible = useSyncExternalStore(watchVisibility, () => !document.hidden);
  const live = Boolean(navigator.mediaDevices?.getUserMedia);
  const [problem, setProblem] = useState(
    live ? '' : 'A câmera ao vivo só funciona em endereço seguro (https). Use uma foto ou digite.',
  );
  const [message, setMessage] = useState('');
  const [typed, setTyped] = useState('');
  const found = useEffectEvent(onCode);
  const initialSkip = useEffectEvent(() => skip);

  useEffect(() => {
    const element = video.current;
    if (!element || !visible || !navigator.mediaDevices?.getUserMedia) return;
    let stream: MediaStream | null = null;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const stop = () => {
      stopped = true;
      clearTimeout(timer);
      stream?.getTracks().forEach((track) => track.stop());
    };

    async function start(target: HTMLVideoElement) {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 } },
        });
        if (stopped) return stop();
        target.srcObject = stream;
        await target.play();
      } catch (error) {
        if (!stopped) setProblem(cameraProblem(error));
        return;
      }
      let detector;
      try {
        detector = await loadDetector();
      } catch {
        if (!stopped) setProblem(UNAVAILABLE);
        return;
      }
      let blocked = initialSkip();
      let without = 0;
      const look = async () => {
        if (stopped) return;
        if (target.readyState >= 2) {
          const results = await detector.detect(target).catch(() => []);
          const code = results.map((r) => normalizeBarcode(r.rawValue)).find(Boolean);
          without = code === blocked ? 0 : without + 1;
          if (without >= GONE_AFTER) blocked = '';
          if (code && code !== blocked && !stopped) {
            stop();
            navigator.vibrate?.(60);
            found(code);
            return;
          }
        }
        timer = setTimeout(() => void look(), 180);
      };
      void look();
    }

    void start(element);
    return stop;
  }, [visible]);

  async function readPhoto(file: File) {
    setMessage('Lendo a foto…');
    let detector;
    try {
      detector = await loadDetector();
    } catch {
      setMessage(UNAVAILABLE);
      return;
    }
    try {
      const bitmap = await createImageBitmap(file);
      const results = await detector.detect(bitmap);
      bitmap.close();
      const code = results.map((r) => normalizeBarcode(r.rawValue)).find(Boolean);
      if (code) onCode(code);
      else setMessage(NOT_FOUND);
    } catch {
      setMessage(NOT_FOUND);
    }
  }

  function search(event: FormEvent) {
    event.preventDefault();
    const code = normalizeBarcode(typed);
    if (code) onCode(code);
    else setMessage('Código inválido. Confira os números.');
  }

  return (
    <div className="flex flex-col gap-3.5">
      <div className="relative flex aspect-4/3 w-full max-w-full items-center justify-center overflow-hidden rounded-[32px] bg-[#131b15] text-[#f4f6ee]">
        <video
          ref={video}
          muted
          playsInline
          aria-label="Imagem da câmera"
          className="absolute inset-0 size-full object-cover"
          hidden={Boolean(problem)}
        />
        {problem ? (
          <p role="status" className="px-6 text-center text-sm font-bold">
            {problem}
          </p>
        ) : (
          // Moldura onde o código deve ficar.
          <span
            aria-hidden
            className="pointer-events-none relative h-2/5 w-3/4 rounded-2xl border-3 border-[#c9ddbd]"
          />
        )}
      </div>

      <label className={`${styles.primary} cursor-pointer gap-2.5 focus-within:outline-3`}>
        <Camera aria-hidden size={20} />
        Tirar foto do código
        <input
          type="file"
          accept="image/*"
          capture="environment"
          className="sr-only"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (file) void readPhoto(file);
          }}
        />
      </label>

      <form className="flex gap-2.5" onSubmit={search}>
        <input
          className={styles.input}
          inputMode="numeric"
          autoComplete="off"
          maxLength={20}
          aria-label="Código de barras"
          placeholder="Ou digite o código"
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
        />
        <button
          type="submit"
          className="border-accent text-accent shrink-0 rounded-full border px-5 text-sm font-extrabold"
        >
          Buscar
        </button>
      </form>
      {message && (
        <p role="alert" className="text-center text-sm font-bold">
          {message}
        </p>
      )}
    </div>
  );
}
