import { Plus, X } from 'lucide-react';
import { useState, type ClipboardEvent, type FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router';
import { newId } from '../../data/id';
import { NAME_MAX, remove } from '../../domain/items';
import {
  RECIPE_NAME_MAX,
  SERVINGS_MAX,
  STEPS_MAX,
  createRecipe,
  parseAmountText,
  parseIngredient,
  updateRecipe,
  type RecipeInput,
} from '../../domain/recipes';
import { recipeLines, type ImportedRecipe } from '../../domain/recipeImport';
import type { Ingredient, Recipe } from '../../domain/types';
import { RECIPE_UNITS, type RecipeUnit } from '../../domain/units';
import { BackLink, Heading, Screen } from '../../ui/layout';
import { EmptyState, Field } from '../../ui/parts';
import { recipePath } from '../../ui/recipes';
import { useSession } from '../../ui/session';
import { useLeave } from '../../ui/useLeave';
import { styles } from '../../ui/styles';
import { useActions } from '../../ui/useActions';
import { PasteRecipe } from './PasteRecipe';

interface Row {
  key: string;
  name: string;
  quantity: string;
  /** vazio = a gosto */
  unit: string;
}

const toRow = (i: Ingredient): Row => ({
  key: newId(),
  name: i.name,
  quantity: i.quantity?.toLocaleString('pt-BR', { useGrouping: false, maximumFractionDigits: 3 }) ?? '',
  unit: i.unit ?? '',
});

const field = 'bg-bg min-h-12 w-full min-w-0 rounded-full px-4 text-base';

function Form({ initial }: { initial?: Recipe }) {
  const session = useSession();
  const actions = useActions();
  const navigate = useNavigate();
  const leave = useLeave();
  const [name, setName] = useState(initial?.name ?? '');
  const [servings, setServings] = useState(initial?.servings ?? '');
  const [steps, setSteps] = useState(initial?.steps ?? '');
  const [rows, setRows] = useState<Row[]>(() => initial?.ingredients.map(toRow) ?? []);
  const [line, setLine] = useState('');
  const [error, setError] = useState('');
  const [confirming, setConfirming] = useState(false);
  const known = session.store.all('items').filter((i) => !i.deletedAt);

  const change = (key: string, patch: Partial<Row>) =>
    setRows((old) => old.map((r) => (r.key === key ? { ...r, ...patch } : r)));

  const read = (text: string) => recipeLines(text).map((l) => toRow(parseIngredient(l)));

  /** Receita inteira: completa o que está vazio e acrescenta os ingredientes, sem apagar o digitado. */
  function fill(recipe: ImportedRecipe) {
    setName((old) => (old.trim() ? old : recipe.name));
    setServings((old) => (old.trim() ? old : recipe.servings));
    setSteps((old) => (old.trim() ? old : recipe.steps));
    setRows((old) => [...old, ...recipe.ingredients.map(toRow)]);
    setError('');
  }

  function add() {
    if (!line.trim()) return;
    setRows((old) => [...old, ...read(line)]);
    setLine('');
    setError('');
  }

  /** Colar a lista inteira de uma receita cria um ingrediente por linha. */
  function paste(event: ClipboardEvent<HTMLInputElement>) {
    const text = event.clipboardData.getData('text');
    if (!text.trim().includes('\n')) return;
    event.preventDefault();
    setRows((old) => [...old, ...read(text)]);
    setError('');
  }

  function save(event: FormEvent) {
    event.preventDefault();
    setError('');
    try {
      // O que ficou digitado no campo de adicionar também entra.
      const all = [...rows, ...read(line)].filter((r) => r.name.trim() || r.quantity.trim());
      const input: RecipeInput = {
        name,
        servings,
        steps,
        ingredients: all.map((r) => {
          const quantity = parseAmountText(r.quantity);
          return {
            name: r.name,
            quantity,
            unit: quantity === null ? null : ((r.unit || 'un') as RecipeUnit),
          };
        }),
      };
      let saved: Recipe;
      if (initial) {
        const current = session.store.get('recipes', initial.id);
        if (!current || current.deletedAt) throw new Error('Esta receita foi excluída por alguém da casa.');
        saved = updateRecipe(current, input);
      } else saved = createRecipe(input, { id: newId() });
      if (!actions.apply({ recipes: [saved] }, 'Receita salva.')) return;
      session.track('salvou_receita');
      leave(recipePath(saved), Boolean(initial));
    } catch (e) {
      setError((e as Error).message);
    }
  }

  function destroy() {
    if (!confirming) {
      setConfirming(true);
      return;
    }
    const current = initial && session.store.get('recipes', initial.id);
    if (current) actions.apply({ recipes: [remove(current)] }, 'Receita excluída.');
    navigate('/receitas', { replace: true });
  }

  const title = initial ? 'Editar receita' : 'Nova receita';

  return (
    <Screen
      title={title}
      header={
        <>
          <BackLink to={initial ? recipePath(initial) : '/receitas'} label="Voltar" />
          <Heading title={title} />
        </>
      }
    >
      <form noValidate className="flex flex-col gap-3.5" onSubmit={save}>
        {!initial && <PasteRecipe onRead={fill} />}
        <Field label="Nome da receita" htmlFor="recipe-name">
          <input
            id="recipe-name"
            className={styles.input}
            maxLength={RECIPE_NAME_MAX}
            autoComplete="off"
            placeholder="Ex.: Pão caseiro"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </Field>
        <Field label="Rende (opcional)" htmlFor="servings">
          <input
            id="servings"
            className={styles.input}
            maxLength={SERVINGS_MAX}
            autoComplete="off"
            placeholder="Ex.: 2 pães"
            value={servings}
            onChange={(e) => setServings(e.target.value)}
          />
        </Field>

        <h2>Ingredientes</h2>
        <datalist id="ingredient-names">
          {known.map((i) => (
            <option key={i.id} value={i.name} />
          ))}
        </datalist>
        <ul className="flex flex-col gap-2.5">
          {rows.map((row, i) => (
            <li
              key={row.key}
              data-testid="ingredient-row"
              className="bg-surface shadow-soft flex flex-col gap-2 rounded-3xl p-3"
            >
              <div className="flex gap-1">
                <input
                  className={field}
                  aria-label={`Ingrediente ${i + 1}`}
                  list="ingredient-names"
                  maxLength={NAME_MAX}
                  autoComplete="off"
                  value={row.name}
                  onChange={(e) => change(row.key, { name: e.target.value })}
                />
                <button
                  type="button"
                  aria-label={`Remover ingrediente ${i + 1}`}
                  className="text-muted flex size-12 shrink-0 items-center justify-center"
                  onClick={() => setRows((old) => old.filter((r) => r.key !== row.key))}
                >
                  <X aria-hidden size={18} />
                </button>
              </div>
              <div className="grid grid-cols-[6rem_1fr] gap-2">
                <input
                  className={field}
                  aria-label={`Quantidade do ingrediente ${i + 1}`}
                  autoComplete="off"
                  placeholder="Qtd."
                  value={row.quantity}
                  onChange={(e) => change(row.key, { quantity: e.target.value })}
                />
                <select
                  className={field}
                  aria-label={`Medida do ingrediente ${i + 1}`}
                  value={row.unit}
                  onChange={(e) => change(row.key, { unit: e.target.value })}
                >
                  <option value="">a gosto</option>
                  {RECIPE_UNITS.map((u) => (
                    <option key={u}>{u}</option>
                  ))}
                </select>
              </div>
            </li>
          ))}
        </ul>

        <div className="flex gap-2.5">
          <input
            className={styles.input}
            aria-label="Adicionar ingrediente"
            placeholder="2 xícaras de farinha"
            autoComplete="off"
            enterKeyHint="enter"
            value={line}
            onChange={(e) => setLine(e.target.value)}
            onPaste={paste}
            onKeyDown={(e) => {
              if (e.key !== 'Enter') return;
              e.preventDefault();
              add();
            }}
          />
          <button
            type="button"
            aria-label="Incluir ingrediente"
            className={styles.roundPrimary}
            onClick={add}
          >
            <Plus aria-hidden />
          </button>
        </div>
        <p className="text-muted px-1.5 text-sm">
          Escreva como na receita, ou cole a lista inteira (um ingrediente por linha). Receitas em inglês
          funcionam: 2 cups flour, 1 tbsp sugar, 8 oz butter.
        </p>

        <Field label="Modo de preparo (opcional)" htmlFor="steps">
          <textarea
            id="steps"
            rows={6}
            className="bg-surface shadow-soft border-edge w-full rounded-3xl border px-4.5 py-3 text-base"
            maxLength={STEPS_MAX}
            value={steps}
            onChange={(e) => setSteps(e.target.value)}
          />
        </Field>

        {error && (
          <p role="alert" className="text-berry-ink text-sm font-bold">
            {error}
          </p>
        )}
        <button type="submit" className={styles.primary}>
          Salvar receita
        </button>
        {initial && (
          <button type="button" className={styles.textDanger} onClick={destroy}>
            {confirming ? 'Toque de novo para excluir' : 'Excluir receita'}
          </button>
        )}
      </form>
    </Screen>
  );
}

export const NewRecipe = () => <Form />;

function Edit({ id }: { id: string }) {
  const session = useSession();
  // Fotografia ao abrir: mudanças de outras pessoas não apagam o que está sendo digitado.
  const [initial] = useState(() => session.store.get('recipes', id));
  if (!initial || initial.deletedAt)
    return (
      <Screen
        title="Editar receita"
        header={
          <>
            <BackLink to="/receitas" label="Voltar às receitas" />
            <Heading title="Editar receita" />
          </>
        }
      >
        <EmptyState title="Receita não encontrada" text="Ela pode ter sido excluída por alguém da casa." />
      </Screen>
    );
  return <Form initial={initial} />;
}

export function EditRecipe() {
  const { id = '' } = useParams();
  return <Edit key={id} id={id} />;
}
