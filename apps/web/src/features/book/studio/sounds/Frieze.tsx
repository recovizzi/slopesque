// The frieze of the pages in the Sons tab (openspec add-book-app, book-app « Poser les sons sur les pages »; spec
// F-173, F-175): the pages by spread on one line that scrolls, the spread open in the middle — or, « Tout voir », on
// as many lines as they need —, under each page its ambience and its effect (FriezePage.tsx; what it shows is the
// model's `friezeOf`). A sound is put by carrying it from the list (or « Silence ») onto a page, or by choosing it and
// then touching a page; a mark is carried to another page, moved by ← →, taken off by ✕ or Suppr. Échap lets a chosen
// sound go.
import {
  clearMark,
  friezeOf,
  markOf,
  moveMark,
  pageLabel,
  SILENCE,
  type FriezePage as Page,
  type SoundTrack,
} from '@slopesque/book';
import { useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { Note, ScrollArea, cls, cssVars, revealIn } from '../../../../design';
import type { Live } from '../../session/live';
import { goTo } from '../../session/pages';
import { useStudio } from '../../session/state';
import type { Held, SoundDrag } from './drag';
import { FriezePage, type MarkInfo } from './FriezePage';
import { editPlan, soundColour } from './model';

export interface FriezeProps {
  live: Live;
  drag: SoundDrag;
  /** The frieze's scrolled box (the carrying scrolls it near its sides). */
  scroller: RefObject<HTMLElement | null>;
  /** « Tout voir »: on several lines. */
  all: boolean;
  /** The sound chosen to put on a page (a sound's id or « Silence »), and how it is let go. */
  armed: string | null;
  onArmed(mark: string | null): void;
  onPut(pageId: string, mark: string): void;
  onListen(pageId: string): void;
}

/** The track a carried thing would land on, over a page. */
function overTrack(held: Held | null, pageId: string, kindOf: (mark: string) => SoundTrack | null) {
  if (!held || held.over !== pageId) return null;
  return held.what.kind === 'move' ? held.what.track : kindOf(held.what.mark);
}

export function Frieze({ live, drag, scroller, all, armed, onArmed, onPut, onListen }: FriezeProps) {
  const book = useStudio(s => s.book);
  const current = useStudio(s => s.current);
  const thumbs = useStudio(s => s.thumbs);
  const writable = useStudio(s => s.writable);
  const spreads = useMemo(() => friezeOf(book.sound, book.pages), [book.sound, book.pages]);
  const names = useMemo(() => new Map(book.sound.sounds.map(s => [s.id, s])), [book.sound.sounds]);
  const [chosen, setChosen] = useState<{ pageId: string; track: SoundTrack } | null>(null);
  // the mark a keyboard move asked the focus for, until it has been given
  const focusOn = useRef<string | null>(null);
  const box = useRef<HTMLDivElement>(null);

  // the spread open in view, in the middle
  useEffect(() => {
    if (all) return;
    // the frieze alone scrolls: never the drawer or the studio around it
    const view = scroller.current;
    const el = box.current?.querySelector<HTMLElement>(`[data-frieze-page="${current}"]`);
    if (view && el) revealIn(view, el, { block: 'nearest', inline: 'center' });
  }, [current, all, scroller]);
  // a mark moved by the keyboard keeps the focus on its new page, once
  useEffect(() => {
    const on = focusOn.current;
    if (!on) return;
    focusOn.current = null;
    const view = scroller.current;
    const mark = box.current?.querySelector<HTMLElement>(`[data-mark="${on}"]`);
    mark?.focus({ preventScroll: true });
    if (view && mark) revealIn(view, mark);
  }, [book.sound, scroller]);
  useEffect(() => {
    if (!armed) return;
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      e.preventDefault();
      e.stopPropagation();
      onArmed(null);
    };
    addEventListener('keydown', key, true);
    return () => removeEventListener('keydown', key, true);
  }, [armed, onArmed]);

  const info = (id: string | null, track: SoundTrack): MarkInfo | null => {
    if (id === null) return null;
    if (id === SILENCE) return { track, name: 'Silence', colour: null };
    const s = names.get(id);
    return s ? { track, name: s.name, colour: soundColour(book.sound, id) } : null;
  };
  const kindOf = (mark: string): SoundTrack | null => (mark === SILENCE ? 'ambiance' : (names.get(mark)?.kind ?? null));
  const last = book.pages.length - 1;
  const step = (pageId: string, track: SoundTrack, by: -1 | 1) => {
    const at = book.pages.findIndex(p => p.id === pageId) + by;
    if (at < 0 || at > last) return;
    const to = book.pages[at].id;
    focusOn.current = `${track}:${to}`;
    if (editPlan(live, p => moveMark(p, pageId, to, track))) setChosen({ pageId: to, track });
    else focusOn.current = null;
  };
  const remove = (pageId: string, track: SoundTrack) => {
    editPlan(live, p => clearMark(p, pageId, track));
    setChosen(null);
  };

  const cell = (page: Page | null) => {
    if (!page) return null;
    const id = page.pageId;
    const heardSound = page.ambiance ? names.get(page.ambiance) : null;
    return (
      <FriezePage
        key={id}
        page={page}
        label={pageLabel(book.pages, page.slot)}
        thumb={thumbs.get(id) ?? null}
        current={id === current}
        armed={writable ? armed : null}
        over={overTrack(drag.held, id, kindOf)}
        chosen={chosen?.pageId === id ? chosen.track : null}
        drag={drag}
        writable={writable}
        marks={{
          ambiance: info(markOf(book.sound, id, 'ambiance'), 'ambiance'),
          effect: info(markOf(book.sound, id, 'effect'), 'effect'),
        }}
        heard={heardSound ? { name: heardSound.name, colour: soundColour(book.sound, heardSound.id) } : null}
        onThumb={() => (armed && writable ? onPut(id, armed) : goTo(live, id))}
        onChoose={track => setChosen(track ? { pageId: id, track } : null)}
        onStep={(track, by) => step(id, track, by)}
        onRemove={track => remove(id, track)}
        onListen={() => onListen(id)}
      />
    );
  };
  const armedName = armed === SILENCE ? 'Silence' : armed ? names.get(armed)?.name : null;
  return (
    <div
      className={cls('mph-frieze', all && 'is-all')}
      style={cssVars({ 'mph-page-ratio': `${book.format.trimMm.w} / ${book.format.trimMm.h}` })}
      ref={box}
    >
      <div className="mph-fz-legend" aria-hidden="true">
        <span>Ambiance</span>
        <span>Bruitage</span>
      </div>
      <ScrollArea
        ref={scroller}
        orientation={all ? 'vertical' : 'horizontal'}
        className="mph-fz-scroll"
        viewClassName="mph-fz-list"
        measureOn={`${book.pages.length}-${all}`}
      >
        {spreads.map(s => (
          <div key={`${s.left?.slot}-${s.right?.slot}`} className="mph-fz-spread">
            {cell(s.left)}
            {cell(s.right)}
          </div>
        ))}
      </ScrollArea>
      {armedName && (
        <Note tone="pending" className="mph-fz-armed">
          Touche une page pour y poser « {armedName} » · Échap pour annuler
        </Note>
      )}
    </div>
  );
}
