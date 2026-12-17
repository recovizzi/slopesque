// The properties' Page tab (openspec add-book-app, book-app « Propriétés de la page, du livre et des sons », « Fond de
// page », « Vérifier une page et l'onglet Impression »; spec F-054, F-056, F-058, F-090…F-099, F-097d): the page's
// name, its background, its sounds (sounds/PageSounds.tsx, given by the pane), « Impression : 2 alertes à vérifier »
// (its alerts not checked; nothing when none) that opens the Impression tab on this page, then the chosen element;
// for a cover, its spine and endpapers.
import { backgroundOf, printAlertCounts, printCheck } from '@slopesque/book';
import { useState, type ReactNode } from 'react';
import { Button, Dot, Field, LoadingState, Note, TextInput } from '../../../../design';
import { CoverProps } from '../cover/CoverProps';
import { setImportant, setPageColour, setPageImage } from '../actions';
import type { Live } from '../session/live';
import { indexOf, useStudio } from '../session/state';
import { applyBackground, rename, setBook } from '../session/structure';
import { BackgroundField } from './BackgroundField';
import { ElementProps } from './ElementProps';
import type { BookAssets } from '../assets';

/** « 2 alertes à vérifier ». */
export const alertsToCheck = (n: number) => `${n} alerte${n > 1 ? 's' : ''} à vérifier`;

export interface PageTabProps {
  live: Live;
  assets: BookAssets;
  /** The page's sounds (their slots, what is heard there). */
  sounds?: ReactNode;
  say(message: string): void;
  /** The name's field focused at once (« Renommer la page »). */
  naming: boolean;
}

function NameField({ live, id, name, focus }: { live: Live; id: string; name: string; focus: boolean }) {
  const [text, setText] = useState(name);
  const [was, setWas] = useState(name);
  if (was !== name) {
    setWas(name);
    setText(name);
  }
  const done = () => (text.trim() && text !== name ? rename(live, id, text) : setText(name));
  return (
    <Field label="Nom">
      <TextInput
        value={text}
        maxLength={120}
        autoFocus={focus}
        onChange={e => setText(e.target.value)}
        onBlur={done}
        onKeyDown={e => e.key === 'Enter' && done()}
      />
    </Field>
  );
}

export function PageTab({ live, assets, sounds, say, naming }: PageTabProps) {
  const book = useStudio(s => s.book);
  const id = useStudio(s => s.current);
  const slot = useStudio(s => s.slots.get(s.current));
  const selection = useStudio(s => s.selection);
  const writable = useStudio(s => s.writable);
  const index = indexOf(book, id);
  const ref = book.pages[index];
  const mounted = useStudio(s => s.editorPage === s.current);
  const broken = useStudio(s => s.broken.get(s.current));
  if (!ref) return null;
  if (!slot)
    return broken ? (
      // in red, said once: the page itself already says it aloud
      <Note tone="danger">Cette page ne se lit pas : {broken}</Note>
    ) : (
      <LoadingState>Lecture de la page…</LoadingState>
    );
  const { page } = slot;
  const { warn, danger } = printAlertCounts(printCheck(page, book));
  const open = warn + danger;
  const editor = mounted ? live.editor.current : null;
  const cover = ref.role === 'cover-front' || ref.role === 'cover-back';
  const one = selection.length === 1 ? selection[0] : null;
  return (
    <div className="mph-page-tab">
      {writable && <NameField key={id} live={live} id={id} name={ref.name} focus={naming} />}
      {writable && (
        <BackgroundField
          colour={backgroundOf(page).color}
          cover={cover}
          onColour={(c, picking) => void setPageColour(live, id, c, picking)}
          onImage={f => void setPageImage(live, id, f).catch(() => say('Cette image ne se lit pas.'))}
          onApply={async to => {
            const n = await applyBackground(live, id, to);
            say(n ? `Fond appliqué à ${n} page${n > 1 ? 's' : ''}.` : 'Aucune page à changer.');
          }}
        />
      )}
      {cover && writable && (
        <CoverProps
          book={book}
          coverBackground={backgroundOf(page).color}
          onChange={patch => setBook(live, patch)}
          putImage={assets.put}
          assetUrl={assets.url}
        />
      )}
      {sounds}
      {open > 0 && (
        <Button
          variant="ghost"
          size="sm"
          className="mph-print-to-check"
          onClick={() => live.s.getState().set({ propsTab: 'print', printFilter: 'page' })}
        >
          <Dot color={danger ? 'var(--danger)' : 'var(--warn)'} aria-hidden="true" />
          Impression : {alertsToCheck(open)}
        </Button>
      )}
      {one && writable && (
        <ElementProps
          book={book}
          index={index}
          page={page}
          id={one}
          editor={editor}
          onImportant={on => setImportant(live, id, [one], on)}
        />
      )}
    </div>
  );
}
