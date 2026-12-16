// The book's binding (openspec add-book-app, « Nouveau livre », « Propriétés »; spec F-040b, F-069d; R2B-02): « Relié »,
// a hard cover with its spine, « Non relié (agrafé) », a soft one like a magazine's, or « Dos carré collé », a soft one
// glued around a flat spine; then a soft cover's finish (« Impression » or « Papier »). The same block in « Nouveau
// livre » and in the book's properties, one choice a row; the finish last chosen comes back when the book is made soft
// again, and stays when it goes from one soft binding to the other.
import { HARDCOVER, type Binding, type CoverFinish } from '@slopesque/book';
import { useState } from 'react';
import { Choice, Field, Segmented } from '../../../design';

export const BINDING_WORDS: Readonly<Record<Binding['kind'], { title: string; help: string }>> = {
  hardcover: { title: 'Relié', help: 'Couverture rigide, avec un dos' },
  softcover: { title: 'Non relié (agrafé)', help: 'Souple, comme un magazine' },
  perfectbound: { title: 'Dos carré collé', help: 'Souple, avec un dos plat collé' },
};

export const FINISH_WORDS: Readonly<Record<CoverFinish, { label: string; help: string }>> = {
  print: { label: 'Impression', help: 'Un léger brillant, comme une couverture imprimée.' },
  paper: { label: 'Papier', help: 'Mate, du même papier que les pages.' },
};

/** The binding in a few words (« Dos carré collé, couverture Papier »). */
export const bindingLabel = (b: Binding): string =>
  b.kind === 'hardcover'
    ? BINDING_WORDS.hardcover.title
    : `${BINDING_WORDS[b.kind].title}, couverture ${FINISH_WORDS[b.finish].label}`;

const KINDS: readonly Binding['kind'][] = ['hardcover', 'softcover', 'perfectbound'];

export interface BindingChoiceProps {
  value: Binding;
  onChange(binding: Binding): void;
  disabled?: boolean;
}

export function BindingChoice({ value, onChange, disabled }: BindingChoiceProps) {
  const soft = value.kind === 'hardcover' ? null : value;
  const [finish, setFinish] = useState<CoverFinish>(soft ? soft.finish : 'print');
  // the finish last shown, kept for the next time the book is made soft
  if (soft && soft.finish !== finish) setFinish(soft.finish);
  const bound = (kind: Binding['kind']): Binding => (kind === 'hardcover' ? HARDCOVER : { kind, finish });
  return (
    <>
      <Field label="Reliure" as="div">
        <div className="mph-binding" role="group" aria-label="Reliure">
          {KINDS.map(kind => (
            <Choice
              key={kind}
              title={BINDING_WORDS[kind].title}
              help={BINDING_WORDS[kind].help}
              selected={value.kind === kind}
              disabled={disabled}
              onClick={() => value.kind !== kind && onChange(bound(kind))}
            />
          ))}
        </div>
      </Field>
      {soft && (
        <Field label="Couverture" as="div" help={FINISH_WORDS[soft.finish].help}>
          <Segmented
            label="Finition de la couverture"
            fill
            value={soft.finish}
            onChange={f => f !== soft.finish && onChange({ kind: soft.kind, finish: f })}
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
