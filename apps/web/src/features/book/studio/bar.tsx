// The book's bar (openspec add-book-app, book-app « Barre du livre »; spec F-059h, F-058, F-059g): the title — a click
// renames the book —, its saving state under it (« Enregistré », « Enregistrement… », « Échec — Réessayer » in red,
// a click tries again), and « ‹ 3 / 14 › » between the title and the actions (its middle opens the pages' grid; the
// low studio folds its strip of pages into it).
import { pageLabel, slugFromTitle } from '@slopesque/book';
import { useState } from 'react';
import { IconButton, Pressable, TextInput, Toolbar } from '../../../design';
import type { Live } from './session/live';
import { step } from './session/pages';
import { indexOf, useStudio } from './session/state';
import { setBook } from './session/structure';

export const SAVED = 'Enregistré';
export const SAVING = 'Enregistrement…';
export const SAVE_FAILED = 'Échec — Réessayer';

export function BookTitle({ live }: { live: Live }) {
  const title = useStudio(s => s.book.title);
  const slug = useStudio(s => s.book.slug);
  const writable = useStudio(s => s.writable);
  const [editing, setEditing] = useState<string | null>(null);
  if (!writable) return <span className="mph-studio-title">{title}</span>;
  if (editing === null)
    return (
      <Pressable className="mph-studio-title is-button" title="Renommer le livre" onClick={() => setEditing(title)}>
        {title}
      </Pressable>
    );
  const done = () => {
    const t = editing.trim();
    setEditing(null);
    if (t && t !== title) setBook(live, { title: t, slug: slug === slugFromTitle(title) ? slugFromTitle(t) : slug });
  };
  return (
    <TextInput
      className="mph-studio-title-field"
      aria-label="Titre du livre"
      value={editing}
      maxLength={120}
      autoFocus
      onChange={e => setEditing(e.target.value)}
      onBlur={done}
      onKeyDown={e => {
        if (e.key === 'Enter') done();
        if (e.key === 'Escape') {
          e.preventDefault();
          setEditing(null);
        }
      }}
    />
  );
}

export function SaveStatus({ live }: { live: Live }) {
  const save = useStudio(s => s.save);
  const writable = useStudio(s => s.writable);
  // one live region whatever the state: a failure that turns the state into a button is said too
  return (
    <span role="status">
      {!writable ? (
        <span className="mph-save">Lecture seule</span>
      ) : save.kind === 'failed' ? (
        <Pressable
          className="mph-save is-failed"
          data-urgent
          title={save.message}
          onClick={() => void live.saver.flush()}
        >
          {SAVE_FAILED}
        </Pressable>
      ) : (
        <span className="mph-save">{save.kind === 'saving' ? SAVING : SAVED}</span>
      )}
    </span>
  );
}

/** « ‹ Page 6 / 12 › »: the page open among the interior pages (C1, C4 for the covers); a pill of round buttons
 *  (the library's Toolbar: their hover follows its shape). */
export function PageNav({ live, onGrid }: { live: Live; onGrid(): void }) {
  const book = useStudio(s => s.book);
  const current = useStudio(s => s.current);
  const at = indexOf(book, current);
  const interior = book.pages.length - 2;
  const label = pageLabel(book.pages, Math.max(0, at));
  return (
    <nav aria-label="Pages" className="mph-page-nav">
      <Toolbar label="Changer de page" size="lg">
        <IconButton icon="chevronLeft" label="Page précédente" tip disabled={at <= 0} onClick={() => step(live, -1)} />
        <Pressable className="mph-page-nav-label" title="Toutes les pages" onClick={onGrid}>
          {/^\d+$/.test(label) && <span className="mph-page-nav-word">Page </span>}
          {label} <span className="mph-page-nav-of">/ {interior}</span>
        </Pressable>
        <IconButton
          icon="chevronRight"
          label="Page suivante"
          tip
          disabled={at >= book.pages.length - 1}
          onClick={() => step(live, 1)}
        />
      </Toolbar>
    </nav>
  );
}
