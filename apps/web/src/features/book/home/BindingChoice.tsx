// The book's binding (openspec add-book-app, « Nouveau livre », « Propriétés »; spec F-040b, F-069d): « Relié », a hard
// cover with its spine, or « Non relié », a soft one like a magazine's, then its cover's finish (« Impression » or
// « Papier »). The same block in « Nouveau livre » and in the book's properties; the finish last chosen comes back
// when the book is made soft again.
import { HARDCOVER, type Binding, type CoverFinish } from '@slopesque/book';
import { useState } from 'react';
import { Choice, Field, Segmented } from '../../../design';

export const BINDING_WORDS: Readonly<Record<Binding['kind'], { title: string; help: string }>> = {
  hardcover: { title: 'Relié', help: 'Couverture rigide, avec un dos' },
  softcover: { title: 'Non relié', help: 'Souple, comme un magazine' },
  perfectbound: { title: 'Dos carré collé', help: 'Souple, avec un dos plat' },
};

export const FINISH_WORDS: Readonly<Record<CoverFinish, { label: string; help: string }>> = {
  print: { label: 'Impression', help: 'Un léger brillant, comme une couverture imprimée.' },
  paper: { label: 'Papier', help: 'Mate, du même papier que les pages.' },
};

/** The binding in a few words (« Non relié, couverture Papier »). */
export const bindingLabel = (b: Binding): string =>
  b.kind === 'hardcover'
    ? BINDING_WORDS.hardcover.title
    : `${BINDING_WORDS[b.kind].title}, couverture ${FINISH_WORDS[b.finish].label}`;

export interface BindingChoiceProps {
  value: Binding;
  onChange(binding: Binding): void;
  disabled?: boolean;
}

export function BindingChoice({ value, onChange, disabled }: BindingChoiceProps) {
  const [finish, setFinish] = useState<CoverFinish>(value.kind === 'softcover' ? value.finish : 'print');
  const soft = value.kind === 'softcover' ? value : null;
  // the finish last shown, kept for the next time the book is made soft
  if (soft && soft.finish !== finish) setFinish(soft.finish);
  return (
    <>
      <Field label="Reliure" as="div">
        <div className="mph-binding" role="group" aria-label="Reliure">
          <Choice
            title={BINDING_WORDS.hardcover.title}
            help={BINDING_WORDS.hardcover.help}
            selected={!soft}
            disabled={disabled}
            onClick={() => soft && onChange(HARDCOVER)}
          />
          <Choice
            title={BINDING_WORDS.softcover.title}
            help={BINDING_WORDS.softcover.help}
            selected={!!soft}
            disabled={disabled}
            onClick={() => !soft && onChange({ kind: 'softcover', finish })}
          />
        </div>
      </Field>
      {soft && (
        <Field label="Couverture" as="div" help={FINISH_WORDS[soft.finish].help}>
          <Segmented
            label="Finition de la couverture"
            fill
            value={soft.finish}
            onChange={f => f !== soft.finish && onChange({ kind: 'softcover', finish: f })}
            options={[
              { value: 'print', label: FINISH_WORDS.print.label, disabled },
              { value: 'paper', label: FINISH_WORDS.paper.label, disabled },
            ]}
          />
        </Field>
      )}
    </>
  );
}
