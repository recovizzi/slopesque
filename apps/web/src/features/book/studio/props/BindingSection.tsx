// The Livre tab's « Reliure » (openspec add-book-app, book-app « Propriétés »; spec F-069d, F-097b): « Relié » or « Non
// relié » and its cover's finish, as in « Nouveau livre »; a change is a step of the structure's history (Annuler
// undoes it), said by a note — what it changes on the covers, the spine, the pages by 4 —; then the print check's
// lines about the binding.
import type { Binding } from '@slopesque/book';
import { useState, type ReactNode } from 'react';
import { Note } from '../../../../design';
import { BindingChoice } from '../../home/BindingChoice';
import { rebind } from '../session/binding';
import type { Live } from '../session/live';
import { useStudio } from '../session/state';

/** What a binding means for the book, and what changing it does. */
export const BINDING_NOTES: Readonly<Record<Binding['kind'], string>> = {
  hardcover: 'Couvertures en carton avec rabats, et un dos.',
  softcover: 'Couvertures repérées comme des pages, sans dos ; pages par 4.',
  perfectbound: 'Couvertures repérées comme des pages, et un dos plat de la largeur des pages.',
};
export const REBIND_NOTE = 'Changer refait les repères des couvertures (à vérifier) ; Annuler revient en arrière.';

export function BindingSection({ live, alerts }: { live: Live; alerts?: ReactNode }) {
  const binding = useStudio(s => s.book.binding);
  const [busy, setBusy] = useState(false);
  return (
    <section className="mph-binding-props" aria-label="Reliure">
      <BindingChoice
        value={binding}
        disabled={busy}
        onChange={b => {
          setBusy(true);
          void rebind(live, b).finally(() => setBusy(false));
        }}
      />
      <Note>
        {BINDING_NOTES[binding.kind]} {REBIND_NOTE}
      </Note>
      {alerts}
    </section>
  );
}
