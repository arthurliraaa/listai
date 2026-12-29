// Itens sem código de barras (hortifrúti, açougue, padaria): escolher pelo nome e informar o preço.
import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { CartBar } from '../../ui/CartBar';
import { BackLink, Heading, Screen } from '../../ui/layout';
import { useMarkets } from '../../ui/market';
import { MarketSelect, NewMarketForm } from '../../ui/MarketPicker';
import { PriceForm } from '../../ui/PriceForm';
import { TypeCard } from '../../ui/TypeCard';
import { TypePicker } from '../../ui/TypePicker';

export function NoCode() {
  const [params, setParams] = useSearchParams();
  const item = params.get('item')?.trim() ?? '';
  const { markets, current } = useMarkets();
  const [adding, setAdding] = useState(false);
  const clear = () => setParams({}, { replace: true });

  return (
    <Screen
      title="Sem código"
      header={
        <>
          <BackLink fixed to="/mercado" label="Voltar ao leitor" />
          <Heading title="Sem código" />
        </>
      }
      footer={<CartBar />}
    >
      {current && (
        <div className="flex items-center justify-between gap-3">
          <span className="text-muted text-sm font-bold">Comprando em</span>
          <MarketSelect markets={markets} current={current} onNew={() => setAdding(true)} />
        </div>
      )}
      {!current || adding ? (
        <NewMarketForm
          title={current ? 'Novo mercado' : 'Em qual mercado você está?'}
          onDone={() => setAdding(false)}
        />
      ) : item ? (
        <>
          <TypeCard name={item} action="Trocar" onAction={clear} />
          <PriceForm key={item} subject={{ itemName: item }} market={current} mode="buy" onDone={clear} />
        </>
      ) : (
        <TypePicker onPick={(name) => setParams({ item: name }, { replace: true })} />
      )}
    </Screen>
  );
}
