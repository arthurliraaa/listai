import { ClipboardPaste } from 'lucide-react';
import { useState } from 'react';
import { readRecipeText, type ImportedRecipe } from '../../domain/recipeImport';
import { Field } from '../../ui/parts';
import { useSession } from '../../ui/session';
import { styles } from '../../ui/styles';
import { plural } from '../../ui/syncText';

/** Texto copiado de uma receita: o app separa as partes e preenche o formulário para a pessoa conferir. */
export function PasteRecipe({ onRead }: { onRead: (recipe: ImportedRecipe) => void }) {
  const session = useSession();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  function understand() {
    const recipe = readRecipeText(text);
    const count = recipe.ingredients.length;
    if (!count) {
      setError('Não encontrei ingredientes nesse texto. Deixe um por linha, como "2 ovos".');
      return;
    }
    session.track('colou_receita');
    onRead(recipe);
    setOpen(false);
    setText('');
    setError('');
    setMessage(
      `${plural(count, 'ingrediente encontrado', 'ingredientes encontrados')}. Confira antes de salvar.`,
    );
  }

  return (
    <div className="flex flex-col gap-2.5">
      {!open && (
        <button
          type="button"
          className="border-accent text-accent flex min-h-12.5 items-center justify-center gap-2 rounded-full border px-5 font-extrabold"
          onClick={() => {
            setOpen(true);
            setMessage('');
          }}
        >
          <ClipboardPaste aria-hidden size={18} />
          Colar receita copiada
        </button>
      )}
      {open && (
        <>
          <Field label="Texto da receita" htmlFor="recipe-text">
            <textarea
              id="recipe-text"
              rows={8}
              autoFocus
              className="bg-surface shadow-soft border-edge w-full rounded-3xl border px-4.5 py-3 text-base"
              placeholder="Cole ou escreva a receita inteira: nome, ingredientes e modo de preparo."
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                setError('');
              }}
            />
          </Field>
          {error && (
            <p role="alert" className="text-berry-ink text-sm font-bold">
              {error}
            </p>
          )}
          <button type="button" className={styles.primary} onClick={understand}>
            Separar ingredientes
          </button>
          <button
            type="button"
            className={styles.text}
            onClick={() => {
              setOpen(false);
              setError('');
            }}
          >
            Fechar
          </button>
        </>
      )}
      <p role="status" className="text-muted px-1.5 text-sm empty:hidden">
        {message}
      </p>
    </div>
  );
}
