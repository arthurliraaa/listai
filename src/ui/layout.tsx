import {
  ChevronLeft,
  House,
  Leaf,
  Package,
  ScanBarcode,
  ShoppingBasket,
  Soup,
  Tags,
  Wallet,
} from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, NavLink, useNavigate, useNavigationType } from 'react-router';
import { isoDate } from '../domain/dates';
import { expiryAlerts } from '../domain/items';
import { Logo } from './Logo';
import { Mark } from './Mark';
import { useSession } from './session';
import { styles } from './styles';
import { useDesktop } from './useDesktop';

/** No computador o conteúdo fica no centro, com a largura de --page; no celular ocupa a tela toda. */
const gutter = 'px-[calc(max(0px,(100%-var(--page))/2)+1.375rem)]';

/** Cabeçalho, área que rola e barra de navegação. `wide`: usa mais de uma coluna no computador. */
export function Screen({
  title,
  header,
  children,
  footer,
  nav = false,
  wide = false,
}: {
  title: string;
  header: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  nav?: boolean;
  wide?: boolean;
}) {
  const desktop = useDesktop();
  const type = useNavigationType();
  // Só vale na chegada: a tela aberta não se mexe de novo.
  const [enter] = useState(() => {
    const state = window.history.state as { idx?: number } | null;
    if (type === 'POP' && (state?.idx ?? 0) > 0) return 'back';
    return nav ? 'rise' : 'forward';
  });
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
    <div
      data-enter={enter}
      className={`flex min-h-0 min-w-0 flex-1 flex-col ${wide ? '[--page:72rem]' : '[--page:44rem]'}`}
    >
      <title>{`${title} · Listaí`}</title>
      <header
        className={`stagger flex items-center gap-3.5 ${gutter} pt-[calc(env(safe-area-inset-top,0px)+20px)] pb-3 lg:pt-8`}
      >
        {header}
      </header>
      <main
        className={`stagger flex min-h-0 flex-1 flex-col gap-3.5 overflow-x-hidden overflow-y-auto overscroll-contain ${gutter} pt-2 pb-7 *:shrink-0 lg:pb-24`}
      >
        {children}
      </main>
      <div ref={dock} className="shrink-0">
        {footer && <div className="mx-auto w-full max-w-(--page)">{footer}</div>}
        {nav && !desktop && <Nav />}
      </div>
    </div>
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

const useAlerts = () => expiryAlerts(useSession().store.all('items'), isoDate()).length;
const homeLabel = (alerts: number) => (alerts ? `Início, ${alerts} com alerta de validade` : 'Início');

const MORE = [
  { to: '/precos', label: 'Preços', Icon: Tags },
  { to: '/gastos', label: 'Gastos', Icon: Wallet },
  { to: '/casa', label: 'Casa', Icon: House },
];

/** Menu lateral do computador. Fica à vista em todas as telas. */
export function SideNav() {
  const alerts = useAlerts();
  const house = useSession().household;
  const item = ({ to, label, Icon }: (typeof ITEMS)[number]) => (
    <li key={to}>
      <NavLink
        to={to}
        end={to === '/'}
        aria-label={to === '/' ? homeLabel(alerts) : label}
        className={({ isActive }) =>
          `press relative flex min-h-12 items-center gap-3 rounded-full px-4 font-bold ${
            isActive ? 'text-sage-ink' : 'text-muted hover:bg-surface hover:text-ink'
          }`
        }
      >
        {({ isActive }) => (
          <>
            {isActive && <Mark className="inset-0" />}
            <Icon aria-hidden size={21} strokeWidth={2} />
            <span className="flex-1">{label}</span>
            {to === '/' && alerts > 0 && (
              <span
                data-testid="alert-badge"
                className="bg-berry text-berry-ink min-w-6 rounded-full px-1.5 text-center text-sm leading-6 font-extrabold"
              >
                {alerts}
              </span>
            )}
          </>
        )}
      </NavLink>
    </li>
  );
  return (
    <nav
      aria-label="Principal"
      className="border-line isolate flex w-62 shrink-0 flex-col gap-6 overflow-y-auto border-r px-4 py-7"
    >
      <Link to="/" aria-label="Listaí" className="flex items-center gap-2.5 px-2">
        <Logo size={38} />
        <span className="flex min-w-0 flex-col">
          <span className="font-display text-2xl leading-tight">Listaí</span>
          {house && <span className="text-muted truncate text-sm">{house.name}</span>}
        </span>
      </Link>
      <ul className="flex flex-col gap-1">{ITEMS.map(item)}</ul>
      <ul className="border-line flex flex-col gap-1 border-t pt-5">{MORE.map(item)}</ul>
    </nav>
  );
}

function Nav() {
  const alerts = useAlerts();
  return (
    <nav
      aria-label="Principal"
      className="bg-surface shadow-soft isolate mx-2 mt-1.5 mb-[calc(env(safe-area-inset-bottom,0px)+14px)] grid h-17.5 shrink-0 grid-cols-[repeat(5,auto)] items-center justify-between rounded-full px-3"
    >
      {ITEMS.map(({ to, label, Icon }) =>
        to === '/mercado' ? (
          <Link
            key={to}
            to={to}
            aria-label={label}
            className="press text-ink flex h-14.5 flex-col items-center justify-center gap-1 text-[min(0.875rem,3.9vw)] font-bold"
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
            aria-label={to === '/' ? homeLabel(alerts) : label}
            className={({ isActive }) =>
              `press flex h-14.5 flex-col items-center justify-center gap-1 text-[min(0.875rem,3.9vw)] font-bold ${
                isActive ? 'text-ink [&_svg]:stroke-[2.6]' : 'text-muted'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <span className="relative">
                  {isActive && <Mark className="-inset-x-3.5 -inset-y-1" />}
                  <Icon aria-hidden size={22} strokeWidth={1.8} />
                  {to === '/' && alerts > 0 && (
                    <span
                      data-testid="alert-badge"
                      className="pop bg-berry text-berry-ink absolute -top-1.5 -right-3 min-w-4.5 rounded-full px-1 text-center text-sm leading-4.5 font-extrabold"
                    >
                      {alerts}
                    </span>
                  )}
                </span>
                {label}
              </>
            )}
          </NavLink>
        ),
      )}
    </nav>
  );
}
