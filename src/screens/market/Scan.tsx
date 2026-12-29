// Modo mercado: ler o código, ver o preço antigo e registrar o de hoje.
import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { lookupBarcode, type Lookup } from '../../data/lookup';
import { isStoreCode, normalizeBarcode } from '../../domain/barcode';
import { productDetail, suggestType } from '../../domain/market';
import { pricedTypes, typeOfProduct } from '../../domain/prices';
import type { Market } from '../../domain/types';
import { useWakeLock } from '../../ui/useWakeLock';
import { CartBar } from '../../ui/CartBar';
import { BackLink, Screen } from '../../ui/layout';
import { useMarkets } from '../../ui/market';
import { MarketSelect, NewMarketForm } from '../../ui/MarketPicker';
import { PriceForm, type Subject } from '../../ui/PriceForm';
import { Scanner } from '../../ui/Scanner';
import { lastPlace } from '../../ui/lastPlace';
import { useSession } from '../../ui/session';
import { styles } from '../../ui/styles';
import { TypeCard } from '../../ui/TypeCard';

/** Código ainda não cadastrado: procura o nome e abre o formulário. */
function NewCode({ code, market, onDone }: { code: string; market: Market; onDone: () => void }) {
  const session = useSession();
  const [result, setResult] = useState<Lookup | null>(null);

  useEffect(() => {
    let active = true;
    void lookupBarcode(code).then((answer) => {
      if (active) setResult(answer);
    });
    return () => {
      active = false;
    };
  }, [code]);

  if (!result)
    return (
      <>
        <TypeCard name="Procurando o produto…" detail={code} action="Cancelar" onAction={onDone} />
      </>
    );

  let subject: Subject = { itemName: '', barcode: code };
  if (result.status === 'found') {
    const items = session.store.all('items');
    const known = pricedTypes(session.store.all('prices'), items).map((t) => t.target.name);
    const names = [...items.filter((i) => !i.deletedAt).map((i) => i.name), ...known];
    subject = { itemName: suggestType(result.product.name, names), barcode: code, found: result.product };
  }

  const title =
    result.status === 'found'
      ? result.product.name
      : result.status === 'missing'
        ? 'Produto novo'
        : 'Sem resposta da busca';
  return (
    <>
      <TypeCard name={title} detail={`Código ${code}`} action="Ler outro" onAction={onDone} />
      <p className="text-muted text-sm">
        {result.status === 'found' ? (
          <>
            Confira o tipo. Dados do produto:{' '}
            <a
              className="underline"
              href={`https://world.openfoodfacts.org/product/${code}`}
              target="_blank"
              rel="noreferrer"
            >
              Open Food Facts (ODbL)
            </a>
            .
          </>
        ) : (
          'Diga o tipo uma vez; nas próximas leituras o app já reconhece.'
        )}
      </p>
      <PriceForm subject={subject} market={market} mode="buy" onDone={onDone} />
    </>
  );
}

function Result({ code, market, onDone }: { code: string; market: Market; onDone: () => void }) {
  const session = useSession();
  const products = session.store.all('products');
  // Fixado ao abrir: salvar o primeiro preço cria o produto, e o formulário não deve trocar no meio.
  const [product] = useState(() => products.find((p) => !p.deletedAt && p.barcode === code) ?? null);

  if (isStoreCode(code))
    return (
      <>
        <TypeCard name="Código da balança" detail={code} action="Ler outro" onAction={onDone} />
        <p>
          Esse código é criado pelo mercado para itens pesados e muda a cada pesagem. Registre pelo nome do
          item.
        </p>
        <Link to="/mercado/sem-codigo" className={styles.primary}>
          Registrar item sem código
        </Link>
      </>
    );

  if (!product) return <NewCode code={code} market={market} onDone={onDone} />;

  const name = typeOfProduct(product, session.store.all('prices'), session.store.all('items'));
  return (
    <>
      <TypeCard
        name={product.name}
        detail={[name, productDetail(product)].filter(Boolean).join(' · ')}
        action="Ler outro"
        onAction={onDone}
      />
      <PriceForm
        subject={{ itemName: name, product, barcode: code }}
        market={market}
        mode="buy"
        onDone={onDone}
      />
    </>
  );
}

export function Scan() {
  const session = useSession();
  useWakeLock(true);
  const [params, setParams] = useSearchParams();
  const code = normalizeBarcode(params.get('codigo') ?? '');
  const { markets, current } = useMarkets();
  const [adding, setAdding] = useState(false);
  const [last, setLast] = useState(code ?? '');
  const open = (read: string) => {
    setLast(read);
    session.track('leu_codigo');
    setParams({ codigo: read }, { replace: true });
  };
  const again = () => setParams({}, { replace: true });

  return (
    <Screen
      title="Escanear"
      header={
        <>
          <BackLink fixed to={lastPlace()} label="Fechar o leitor" />
          <h1 className="sr-only">Escanear produto</h1>
          <span className="flex-1" />
          {current && <MarketSelect markets={markets} current={current} onNew={() => setAdding(true)} />}
        </>
      }
      footer={<CartBar />}
    >
      {!current || adding ? (
        <NewMarketForm
          title={current ? 'Novo mercado' : 'Em qual mercado você está?'}
          onDone={() => setAdding(false)}
        />
      ) : code ? (
        <Result key={code} code={code} market={current} onDone={again} />
      ) : (
        <>
          <Scanner onCode={open} skip={last} />
          <div className="grid grid-cols-2 gap-2">
            <Link to="/mercado/sem-codigo" className={styles.text}>
              Item sem código
            </Link>
            <Link to="/anotar" className={styles.text}>
              Só anotar um preço
            </Link>
          </div>
        </>
      )}
    </Screen>
  );
}
