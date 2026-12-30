import { useEffect, useState, type ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router';
import { savedInvite } from './data/invite';
import { isOffline } from './data/remote';
import type { Session } from './data/session';
import { screenEvent } from './domain/usage';
import { Admin } from './screens/Admin';
import { FirstHouse, ResetPassword, SignIn, Splash } from './screens/Entry';
import { Home } from './screens/Home';
import { House } from './screens/house/House';
import { Landing } from './screens/Landing';
import { ItemDetail } from './screens/ItemDetail';
import { EditItem, NewItem } from './screens/ItemForm';
import { Annotate } from './screens/market/Annotate';
import { Cart } from './screens/market/Cart';
import { Markets } from './screens/market/Markets';
import { NoCode } from './screens/market/NoCode';
import { Prices } from './screens/market/Prices';
import { Scan } from './screens/market/Scan';
import { Pantry } from './screens/Pantry';
import { PlanDetail } from './screens/plans/PlanDetail';
import { EditPlan, NewPlan } from './screens/plans/PlanForm';
import { Plans } from './screens/plans/Plans';
import { Eat } from './screens/recipes/Eat';
import { Menu } from './screens/recipes/Menu';
import { RecipeDetail } from './screens/recipes/RecipeDetail';
import { EditRecipe, NewRecipe } from './screens/recipes/RecipeForm';
import { Recipes } from './screens/recipes/Recipes';
import { Privacy } from './screens/Privacy';
import { ShoppingList } from './screens/ShoppingList';
import { Spending } from './screens/Spending';
import { Waste } from './screens/Waste';
import { markTutorial, sawTutorial } from './ui/firstUse';
import { closeOpening } from './ui/opening';
import { rememberPlace } from './ui/lastPlace';
import { SideNav } from './ui/layout';
import { SessionContext, canInvite, useSession } from './ui/session';
import { Tutorial } from './ui/Tutorial';
import { useDesktop } from './ui/useDesktop';
import { useToast } from './ui/toastContext';
import { ToastProvider } from './ui/ToastProvider';

/** Sincroniza ao abrir, ao voltar para o app e quando a internet volta. */
function KeepInSync({ session }: { session: Session }) {
  const toast = useToast();
  useEffect(() => {
    const sync = () => {
      session.refresh().catch((error: Error) => {
        if (isOffline(error)) void session.syncNow();
        else toast(error.message);
      });
    };
    const visible = () => {
      if (!document.hidden) sync();
    };
    const storage = (e: StorageEvent) => {
      if (e.key) session.reload(e.key);
    };
    window.addEventListener('online', sync);
    window.addEventListener('storage', storage);
    document.addEventListener('visibilitychange', visible);
    sync();
    return () => {
      window.removeEventListener('online', sync);
      window.removeEventListener('storage', storage);
      document.removeEventListener('visibilitychange', visible);
    };
  }, [session, toast]);
  return null;
}

/** Anota qual tela foi aberta: para contar o uso e para o modo mercado saber para onde voltar. */
function Watch() {
  const session = useSession();
  const { pathname, search } = useLocation();
  const event = screenEvent(pathname);
  const inside = !session.cloud || Boolean(session.household);
  useEffect(() => rememberPlace(pathname, search), [pathname, search]);
  useEffect(() => {
    if (event && inside) session.track(event);
  }, [session, event, inside, pathname]);
  return null;
}

/** Depois de entrar pela primeira vez neste aparelho, mostra como o app funciona. */
function FirstUse() {
  const session = useSession();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(() => session.cloud && !sawTutorial());
  // Quem abriu direto a lista ou o leitor já está fazendo algo: espera a pessoa passar pelo Início.
  if (!open || (pathname !== '/' && pathname !== '/casa')) return null;
  return (
    <Tutorial
      canInvite={canInvite(session)}
      onClose={() => {
        markTutorial();
        setOpen(false);
      }}
    />
  );
}

/** Com a nuvem ligada, o app só abre para quem entrou e tem uma casa. */
function Pages() {
  const session = useSession();
  const { pathname, search, state } = useLocation();
  const desktop = useDesktop();
  const from = (state as { from?: string } | null)?.from ?? '/';

  useEffect(() => {
    if (session.ready) closeOpening();
  }, [session.ready]);

  if (!session.ready) return <Splash />;
  if (pathname === '/privacidade')
    return (
      <Column>
        <Privacy />
      </Column>
    );
  if (session.cloud && pathname === '/casa/nova-senha')
    return (
      <Column>
        <ResetPassword />
      </Column>
    );
  if (session.cloud && !session.user) {
    if (pathname === '/' && !savedInvite()) return <Landing />;
    if (pathname !== '/entrar') return <Navigate to="/entrar" replace state={{ from: pathname + search }} />;
    return (
      <Column>
        <SignIn />
      </Column>
    );
  }
  if (session.cloud && !session.household)
    return (
      <Column>
        <FirstHouse />
      </Column>
    );
  return (
    <div className="mx-auto flex h-dvh max-w-130 flex-col lg:max-w-none lg:flex-row">
      {desktop && <SideNav />}
      <FirstUse />
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/despensa" element={<Pantry />} />
        <Route path="/item/:id" element={<ItemDetail />} />
        <Route path="/novo" element={<NewItem />} />
        <Route path="/editar/:id" element={<EditItem />} />
        <Route path="/lista" element={<ShoppingList />} />
        <Route path="/lista/feiras" element={<Plans />} />
        <Route path="/lista/feiras/nova" element={<NewPlan />} />
        <Route path="/lista/feiras/:id" element={<PlanDetail />} />
        <Route path="/lista/feiras/:id/editar" element={<EditPlan />} />
        <Route path="/casa" element={<House />} />
        <Route path="/mercado" element={<Scan />} />
        <Route path="/mercado/sem-codigo" element={<NoCode />} />
        <Route path="/carrinho" element={<Cart />} />
        <Route path="/anotar" element={<Annotate />} />
        <Route path="/precos" element={<Prices />} />
        <Route path="/gastos" element={<Spending />} />
        <Route path="/desperdicio" element={<Waste />} />
        <Route path="/admin" element={<Admin />} />
        <Route path="/mercados" element={<Markets />} />
        <Route path="/comer" element={<Eat />} />
        <Route path="/cardapio" element={<Menu />} />
        <Route path="/receitas" element={<Recipes />} />
        <Route path="/receitas/nova" element={<NewRecipe />} />
        <Route path="/receitas/:id" element={<RecipeDetail />} />
        <Route path="/receitas/:id/editar" element={<EditRecipe />} />
        <Route path="/entrar" element={<Navigate to={from} replace />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </div>
  );
}

const Column = ({ children }: { children: ReactNode }) => (
  <div className="mx-auto flex h-dvh max-w-130 flex-col">{children}</div>
);

export function App({ session }: { session: Session }) {
  return (
    <SessionContext value={session}>
      <ToastProvider>
        <KeepInSync session={session} />
        {/* A busca da despensa vive no endereço: com transições, digitar rápido perderia letras. */}
        <BrowserRouter useTransitions={false}>
          <Watch />
          <Pages />
        </BrowserRouter>
      </ToastProvider>
    </SessionContext>
  );
}
