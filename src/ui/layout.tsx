import { ChevronLeft, Leaf, Package, ScanBarcode, ShoppingBasket, Soup } from 'lucide-react';
import { useEffect, useRef, type ReactNode } from 'react';
import { Link, NavLink, useNavigate } from 'react-router';
import { isoDate } from '../domain/dates';
import { expiryAlerts } from '../domain/items';
import { useSession } from './session';
import { styles } from './styles';

/** Cabeçalho, área que rola e barra de navegação. */
export function Screen({
  title,
  header,
  children,
  footer,
  nav = false,
}: {
  title: string;
  header: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  nav?: boolean;
}) {
  // O aviso do rodapé precisa saber a altura dos botões para não cobrir nenhum.
  const dock = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = dock.current!;
    const root = document.documentElement.style;
    const observer = new ResizeObserver(() => root.setProperty('--dock', `${element.offsetHeight}px`));
    observer.observe(element);
    return () => {
      observer.disconnect();
      root.removeProperty('--dock');
    };
  }, []);
  return (
    <>
      <title>{`${title} · Listaí`}</title>
      <header className="flex items-center gap-3.5 px-5.5 pt-[calc(env(safe-area-inset-top,0px)+20px)] pb-3">
        {header}
      </header>
      <main className="flex min-h-0 flex-1 flex-col gap-3.5 overflow-y-auto overscroll-contain px-5.5 pt-2 pb-7 *:shrink-0">
        {children}
      </main>
      <div ref={dock} className="shrink-0">
        {footer}
        {nav && <Nav />}
      </div>
    </>
  );
}

export function Heading({ title, subtitle }: { title: string; subtitle?: string | null }) {
  return (
    <div className="min-w-0 flex-1">
      <h1 className="text-3xl">{title}</h1>
      {subtitle && <p className="text-muted text-sm">{subtitle}</p>}
    </div>
  );
}

/**
 * Volta para a tela de onde a pessoa veio, com a busca e os filtros que estavam lá. `to` é o destino de
 * quem abriu esta tela direto, por um link. `fixed` leva sempre para `to`.
 */
export function BackLink({ to, label, fixed = false }: { to: string; label: string; fixed?: boolean }) {
  const navigate = useNavigate();
  const state = window.history.state as { idx?: number } | null;
  const back = !fixed && (state?.idx ?? 0) > 0;
  return (
    <Link
      to={to}
      aria-label={back ? 'Voltar' : label}
      className={styles.round}
      onClick={(e) => {
        if (!back || e.metaKey || e.ctrlKey || e.shiftKey) return;
        e.preventDefault();
        void navigate(-1);
      }}
    >
      <ChevronLeft aria-hidden size={22} />
    </Link>
  );
}

const ITEMS = [
  { to: '/', label: 'Início', Icon: Leaf },
  { to: '/despensa', label: 'Despensa', Icon: Package },
  { to: '/mercado', label: 'Escanear produto', Icon: ScanBarcode },
  { to: '/lista', label: 'Lista', Icon: ShoppingBasket },
  { to: '/receitas', label: 'Receitas', Icon: Soup },
];

function Nav() {
  const alerts = expiryAlerts(useSession().store.all('items'), isoDate()).length;
  return (
    <nav
      aria-label="Principal"
      className="bg-surface shadow-soft mx-2 mt-1.5 mb-[calc(env(safe-area-inset-bottom,0px)+14px)] grid h-17.5 shrink-0 grid-cols-[repeat(5,auto)] items-center justify-between rounded-full px-3"
    >
      {ITEMS.map(({ to, label, Icon }) =>
        to === '/mercado' ? (
          <Link
            key={to}
            to={to}
            aria-label={label}
            className="text-ink flex h-14.5 flex-col items-center justify-center gap-1 text-[min(0.875rem,3.9vw)] font-bold"
          >
            <span className={`${styles.roundPrimary} my-[calc((22px-2.25rem)/2)] size-9!`}>
              <Icon aria-hidden size={20} />
            </span>
            Escanear
          </Link>
        ) : (
          <NavLink
            key={to}
            to={to}
            end={to !== '/lista'}
            aria-label={to === '/' && alerts ? `${label}, ${alerts} com alerta de validade` : label}
            className={({ isActive }) =>
              `flex h-14.5 flex-col items-center justify-center gap-1 text-[min(0.875rem,3.9vw)] font-bold ${
                isActive ? 'text-ink [&_svg]:stroke-[2.6]' : 'text-muted'
              }`
            }
          >
            <span className="relative">
              <Icon aria-hidden size={22} strokeWidth={1.8} />
              {to === '/' && alerts > 0 && (
                <span
                  data-testid="alert-badge"
                  className="bg-berry text-berry-ink absolute -top-1.5 -right-3 min-w-4.5 rounded-full px-1 text-center text-sm leading-4.5 font-extrabold"
                >
                  {alerts}
                </span>
              )}
            </span>
            {label}
          </NavLink>
        ),
      )}
    </nav>
  );
}
