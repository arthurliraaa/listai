import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { newId } from '../../data/id';
import { formatMoney } from '../../domain/money';
import { annotateTemperatures } from '../../domain/temperature';
import { addMissingToList, alreadyListed, checkRecipe, cookRecipe, summary } from '../../domain/recipes';
import type { Recipe } from '../../domain/types';
import { Blob } from '../../ui/Art';
import { BackLink, Heading, Screen } from '../../ui/layout';
import { EmptyState, Segmented, itemPath } from '../../ui/parts';
import { lineDetail, lineTag } from '../../ui/recipeText';
import { SCALES, recipeArt, recipePath, usePantry } from '../../ui/recipes';
import { useSession } from '../../ui/session';
import { styles, tones } from '../../ui/styles';
import { plural } from '../../ui/syncText';
import { useToast } from '../../ui/toastContext';
import { useActions } from '../../ui/useActions';
import { AddToPlan } from '../plans/AddToPlan';

function Detail({ recipe }: { recipe: Recipe }) {
  const pantry = usePantry();
  const actions = useActions();
  const toast = useToast();
  const [scale, setScale] = useState('1');
  const [planning, setPlanning] = useState(false);
  const lines = checkRecipe(recipe, Number(scale), pantry);
  const steps = annotateTemperatures(recipe.steps ?? '');
  const { buying, check, cents, unpriced } = summary(lines);
  const listed = buying.length > 0 && alreadyListed(recipe, lines);

  function send() {
    const items = addMissingToList(recipe, lines, { newId });
    actions.apply({ items }, `${plural(items.length, 'item entrou', 'itens entraram')} na lista de compras.`);
  }

  function cook() {
    const { items, events, untouched } = cookRecipe(lines, pantry, { newId });
    const note = untouched.length ? ` Confira: ${untouched.join(', ')}.` : '';
    if (!items.length) toast(`Nada para descontar sozinho.${note}`);
    else actions.apply({ items, events }, `Descontado da despensa.${note}`);
  }

  return (
    <Screen
      title={recipe.name}
      header={
        <>
          <BackLink to="/receitas" label="Voltar às receitas" />
          <span className="flex-1" />
          <Link
            to={`${recipePath(recipe)}/editar`}
            className="bg-surface shadow-soft flex h-11.5 items-center rounded-full px-4.5 text-sm font-bold"
          >
            Editar
          </Link>
        </>
      }
      footer={
        <div className="flex flex-col px-5.5 pt-1.5 pb-[calc(env(safe-area-inset-bottom,0px)+8px)]">
          {buying.length > 0 &&
            (listed ? (
              <Link to="/lista" className={styles.primary}>
                Já está na lista. Ver a lista
              </Link>
            ) : (
              <button type="button" className={styles.primary} onClick={send}>
                Adicionar o que falta à lista
              </button>
            ))}
          <div className="grid grid-cols-2">
            <button type="button" className={styles.text} onClick={() => setPlanning(true)}>
              Adicionar a uma feira
            </button>
            <button type="button" className={styles.text} onClick={cook}>
              Fiz a receita
            </button>
          </div>
        </div>
      }
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 flex-col wrap-anywhere">
          <h1 className="text-3xl">{recipe.name}</h1>
          <span className="text-muted text-xs">{recipe.servings ?? 'Salva nas receitas da casa'}</span>
        </div>
        <Blob name={recipeArt(recipe)} size={68} />
      </div>

      <Segmented label="Quantidade da receita" options={SCALES} value={scale} onChange={setScale} />

      <ul aria-label="Ingredientes">
        {lines.map((line, i) => {
          const tag = lineTag(line);
          const name = (
            <>
              <strong>{line.name}</strong>
              <span className="text-muted text-xs">{lineDetail(line)}</span>
            </>
          );
          return (
            <li
              key={i}
              data-testid="ingredient"
              className="border-line flex min-h-14 items-center justify-between gap-2.5 border-b py-1.5 last:border-b-0"
            >
              {line.item ? (
                <Link to={itemPath(line.item)} className="flex min-w-0 flex-col wrap-anywhere">
                  {name}
                </Link>
              ) : (
                <span className="flex min-w-0 flex-col wrap-anywhere">{name}</span>
              )}
              <span
                className={`min-w-24 shrink-0 rounded-2xl px-2 py-1.5 text-center text-xs font-extrabold ${
                  tag.tone ? tones[tag.tone] : 'text-muted'
                }`}
              >
                {tag.text}
              </span>
            </li>
          );
        })}
      </ul>

      {buying.length > 0 ? (
        <section
          aria-label="O que comprar"
          className="bg-honey text-honey-ink flex items-center justify-between gap-3 rounded-[28px] px-5 py-3"
        >
          <span className="flex min-w-0 flex-col text-[13px] wrap-anywhere">
            <strong>Comprar</strong>
            {buying.map((line) => (
              <span key={line.name}>{[line.purchase?.label, line.name].filter(Boolean).join(' · ')}</span>
            ))}
            {unpriced > 0 && cents > 0 && (
              <span className="mt-1 text-xs">
                {plural(unpriced, 'item sem preço ficou', 'itens sem preço ficaram')} fora do valor.
              </span>
            )}
          </span>
          {cents > 0 && <span className="font-display shrink-0 text-2xl">{formatMoney(cents)}</span>}
        </section>
      ) : (
        <p className="bg-sage text-sage-ink rounded-[28px] px-5 py-3 font-bold">
          {check ? 'Nada para comprar, mas confira os itens marcados.' : 'Você tem tudo em casa.'}
        </p>
      )}

      {recipe.steps && (
        <section className="flex flex-col gap-1.5">
          <h2>Modo de preparo</h2>
          <p className="wrap-anywhere whitespace-pre-line">{steps.text}</p>
          {steps.count > 0 && (
            <p className="text-muted text-[13px]">
              Temperaturas em °F ganham o valor aproximado em °C. O texto salvo não muda.
            </p>
          )}
        </section>
      )}

      <details>
        <summary className="text-accent min-h-11 cursor-pointer content-center text-sm font-extrabold">
          Tabela de medidas
        </summary>
        <p className="text-muted text-[13px]">
          1 xícara = 240 ml · 1 copo = 200 ml · 1 colher de sopa = 15 ml · 1 colher de chá = 5 ml. O peso em
          gramas é aproximado e muda conforme o ingrediente e o jeito de encher a medida.
        </p>
      </details>
      {planning && <AddToPlan recipe={recipe} initialScale={scale} onClose={() => setPlanning(false)} />}
    </Screen>
  );
}

export function RecipeDetail() {
  const { id = '' } = useParams();
  const recipe = useSession().store.get('recipes', id);

  if (!recipe || recipe.deletedAt)
    return (
      <Screen
        title="Receita"
        nav
        header={
          <>
            <BackLink to="/receitas" label="Voltar às receitas" />
            <Heading title="Receita" />
          </>
        }
      >
        <EmptyState title="Receita não encontrada" text="Ela pode ter sido excluída por alguém da casa." />
      </Screen>
    );
  return <Detail key={recipe.id} recipe={recipe} />;
}
