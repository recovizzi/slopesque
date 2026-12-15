// The properties' Page tab (openspec add-book-app, book-app « Propriétés de la page, du livre et des sons », « Fond de
// page », « Contrôle d'impression »; spec F-054, F-056, F-058, F-090…F-099): the page's name, its background, its
// sounds (sounds/PageSounds.tsx, given by the pane), its print check — each risk in a sentence, choosing an alert chooses its element, a fix
// proposed —, the print marks shown or not, then the chosen element; for a cover, its spine and endpapers.
import { applyPrintFix, backgroundOf, printCheck, printZones, type PrintAlert } from '@slopesque/book';
import { useState, type ReactNode } from 'react';
import { Field, LoadingState, Note, TextInput } from '../../../../design';
import { PrintCheckSection } from '../../print-check/PrintCheckSection';
import { CoverProps } from '../cover/CoverProps';
import { changeDraw, setImportant, setPageColour, setPageImage } from '../actions';
import type { Live } from '../session/live';
import { indexOf, useStudio } from '../session/state';
import { applyBackground, rename, setBook } from '../session/structure';
import { BackgroundField } from './BackgroundField';
import { ElementProps } from './ElementProps';
import type { BookAssets } from '../assets';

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
  const marksShown = useStudio(s => s.marksShown);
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
  const alerts = printCheck(page, book);
  const editor = mounted ? live.editor.current : null;
  const cover = ref.role === 'cover-front' || ref.role === 'cover-back';
  const fix = (a: PrintAlert) =>
    void changeDraw(live, id, d => applyPrintFix(d, a, printZones({ ...page, draw: d }, book)));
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
      <PrintCheckSection
        alerts={alerts}
        onChoose={ids => editor?.select(ids)}
        onFix={fix}
        marksShown={marksShown}
        onMarksShown={on => live.s.getState().set({ marksShown: on })}
      />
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
