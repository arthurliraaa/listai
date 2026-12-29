// Página de apresentação, para quem ainda não entrou.
import {
  ArrowRight,
  Check,
  Clock,
  Package,
  ScanBarcode,
  ShoppingBasket,
  Soup,
  Users,
  Wallet,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import type { ArtName } from '../domain/catalog';
import { Art, Blob } from '../ui/Art';
import { Logo } from '../ui/Logo';
import { Tag } from '../ui/parts';
import { styles, type Tone } from '../ui/styles';

const CREATE = '/entrar?modo=criar';
const wrap = 'mx-auto w-full max-w-270 px-5.5';

const FEATURES = [
  {
    Icon: Package,
    title: 'Despensa',
    text: 'O que tem, o que está acabando e o que falta, com o lugar da casa e a validade.',
  },
  {
    Icon: ShoppingBasket,
    title: 'Lista que se monta sozinha',
    text: 'O que está acabando ou faltando entra na lista, na ordem dos setores do mercado.',
  },
  {
    Icon: Clock,
    title: 'Aviso de validade',
    text: 'Ao abrir o app, você vê o que precisa ser usado primeiro.',
  },
  {
    Icon: ScanBarcode,
    title: 'Modo mercado',
    text: 'Leia o código de barras, anote o preço e veja o total do carrinho antes do caixa.',
  },
  {
    Icon: Wallet,
    title: 'Preços e gastos',
    text: 'Quanto a casa gastou no mês, o que ficou mais caro e onde sai mais em conta.',
  },
  {
    Icon: Soup,
    title: 'Receitas',
    text: 'Veja o que já tem em casa e mande só o que falta para a lista.',
  },
];

const STEPS = [
  { title: 'Marque o que há em casa', text: 'Escolha entre os itens comuns e guarde tudo de uma vez.' },
  { title: 'Convide quem mora com você', text: 'Um link basta. A lista fica igual em todos os celulares.' },
  { title: 'Faça a feira', text: 'Marque o que pegou. Ao finalizar, tudo volta para a despensa.' },
];

function MockRow({
  art,
  name,
  detail,
  done,
}: {
  art: ArtName;
  name: string;
  detail: string;
  done?: boolean;
}) {
  return (
    <div className="border-line flex items-center gap-2.5 border-b py-2 last:border-b-0">
      <span
        className={`flex size-5.5 shrink-0 items-center justify-center rounded-lg border-2 ${
          done ? 'border-fill bg-fill text-on-fill' : 'border-edge'
        }`}
      >
        {done && <Check size={14} strokeWidth={4} />}
      </span>
      <Art name={art} size={32} />
      <span className="flex min-w-0 flex-col leading-tight">
        <strong className={done ? 'text-muted line-through' : ''}>{name}</strong>
        <span className="text-muted text-sm">{detail}</span>
      </span>
    </div>
  );
}

function Bubble({ tone, className, children }: { tone: Tone; className: string; children: ReactNode }) {
  return (
    <span className={`shadow-soft absolute rounded-xl ${className}`}>
      <Tag tone={tone}>{children}</Tag>
    </span>
  );
}

/** Um exemplo da lista, desenhado com as peças do próprio app. */
function Mock() {
  return (
    <div
      role="img"
      aria-label="Exemplo da lista de compras no celular"
      className="relative mx-auto w-full max-w-80"
    >
      <div className="bg-blob blob-shape absolute -inset-x-3 -inset-y-6 -z-10" />
      <div className="bg-bg border-line shadow-soft flex flex-col gap-3 rounded-[40px] border-6 p-4">
        <div className="flex items-baseline justify-between px-1">
          <span className="font-display text-2xl">Lista</span>
          <span className="text-muted text-sm">1 de 4 no carrinho</span>
        </div>
        <div className="bg-fill text-on-fill rounded-3xl px-4 py-3">
          <span className="text-sm font-bold">Previsão da feira</span>
          <div className="font-display text-3xl">R$ 64,30</div>
        </div>
        <div className="bg-surface shadow-soft rounded-3xl px-3.5 py-1.5">
          <MockRow art="banana" name="Banana" detail="1 kg" />
          <MockRow art="tomate" name="Tomate" detail="6 un" />
          <MockRow art="cafe" name="Café" detail="2 pacotes" />
          <MockRow art="leite" name="Leite" detail="3 L" done />
        </div>
      </div>
      <Bubble tone="berry" className="-top-3 -right-1">
        Iogurte vence amanhã
      </Bubble>
      <Bubble tone="honey" className="-bottom-3 left-1">
        O café está acabando
      </Bubble>
    </div>
  );
}

export function Landing() {
  return (
    <div className="min-h-dvh overflow-x-clip pt-[env(safe-area-inset-top,0px)]">
      <title>Listaí: a feira da casa no celular</title>
      <header className={`${wrap} flex items-center justify-between gap-3 py-4`}>
        <span className="flex items-center gap-2.5">
          <Logo size={38} />
          <span className="font-display text-2xl">Listaí</span>
        </span>
        <Link to="/entrar" className={styles.text}>
          Entrar
        </Link>
      </header>

      <main className="flex flex-col gap-16 pt-6 pb-16 md:gap-24 md:pt-12">
        <section className={`${wrap} grid items-center gap-14 md:grid-cols-[1.15fr_1fr]`}>
          <div className="flex flex-col gap-5">
            <p className="text-accent text-sm font-extrabold">Despensa, lista e preços da casa</p>
            <h1 className="text-[clamp(2.4rem,7vw,3.9rem)] leading-[1.05]">
              A feira da casa, sem esquecer e sem comprar repetido.
            </h1>
            <p className="text-muted max-w-130 text-lg">
              O Listaí mostra o que há em casa, monta a lista do que falta e avisa o que usar antes de vencer.
              Todo mundo da casa vê a mesma lista.
            </p>
            <div className="flex flex-wrap gap-3">
              <Link to={CREATE} className={`${styles.primary} gap-2 px-7!`}>
                Criar conta grátis <ArrowRight aria-hidden size={20} />
              </Link>
              <Link to="/entrar" className={`${styles.primary} border-edge! bg-surface! text-ink!`}>
                Já tenho conta
              </Link>
            </div>
            <ul className="text-muted flex flex-wrap gap-x-5 gap-y-1.5 text-sm font-bold">
              {['Instala no celular', 'Funciona sem internet', 'Tema claro e escuro'].map((text) => (
                <li key={text} className="flex items-center gap-1.5">
                  <Check aria-hidden size={16} strokeWidth={3} className="text-accent" /> {text}
                </li>
              ))}
            </ul>
          </div>
          <Mock />
        </section>

        <section className={`${wrap} flex flex-col gap-6`}>
          <h2 className="text-3xl!">O que dá para fazer</h2>
          <ul className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map(({ Icon, title, text }) => (
              <li key={title} className={`${styles.card} flex flex-col gap-2 py-5.5!`}>
                <span className="bg-sage text-sage-ink mb-1 flex size-11.5 items-center justify-center rounded-full">
                  <Icon aria-hidden size={22} />
                </span>
                <h3 className="font-display text-xl">{title}</h3>
                <p className="text-muted">{text}</p>
              </li>
            ))}
          </ul>
        </section>

        <section className={`${wrap} flex flex-col gap-6`}>
          <h2 className="text-3xl!">Como funciona</h2>
          <ol className="grid gap-7 md:grid-cols-3">
            {STEPS.map(({ title, text }, i) => (
              <li key={title} className="flex gap-4">
                <span
                  aria-hidden
                  className="bg-blob blob-shape font-display flex size-13 shrink-0 items-center justify-center text-2xl"
                >
                  {i + 1}
                </span>
                <div className="flex flex-col gap-1">
                  <h3 className="font-display text-xl">{title}</h3>
                  <p className="text-muted">{text}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section className={wrap}>
          <div className="bg-sage text-sage-ink flex flex-col gap-2 rounded-[32px] px-6 py-7 md:px-10">
            <h2 className="flex items-center gap-3">
              <Users aria-hidden size={24} className="shrink-0" /> Só a sua casa vê os seus dados
            </h2>
            <p>
              A despensa, a lista e os preços ficam com quem você convidar. Para melhorar o app, contamos
              apenas quais ferramentas são abertas, nunca o que está escrito nelas. Você pode baixar seus
              dados e excluir a conta quando quiser.
            </p>
          </div>
        </section>

        <section className={`${wrap} flex flex-col items-center gap-5 text-center`}>
          <Blob name="tomate" size={64} />
          <h2 className="text-3xl!">Comece pela sua despensa</h2>
          <Link to={CREATE} className={`${styles.primary} px-8!`}>
            Criar conta
          </Link>
        </section>
      </main>

      <footer className="border-line text-muted border-t py-6 pb-[calc(env(safe-area-inset-bottom,0px)+24px)] text-center text-sm">
        Listaí · a feira da casa no celular
      </footer>
    </div>
  );
}
