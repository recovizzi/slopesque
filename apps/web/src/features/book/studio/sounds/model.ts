// What the Sons tab says and changes of the book's sounds (openspec add-book-app, book-app « Sons d'un livre »,
// « Poser les sons sur les pages »; spec F-171, F-175, T-271): a sound's length and weight in words, its colour on the
// frieze, the sentence of the Page tab (« On entend : Forêt (depuis la page 2) »), and the plan changed in the session,
// each change a step of the structure's history (the model's rules decide: `@slopesque/book` sound/edit.ts).
import {
  hearingAt,
  pageLabel,
  soundsBytes,
  type Book,
  type PageRef,
  type Sound,
  type SoundPlan,
} from '@slopesque/book';
import { hueColor } from '@slopesque/engines';
import { formatBytes } from '../../../../lib/bytes';
import { formatDuration as formatTime } from '../../../../lib/time';
import { changeSounds } from '../../session/history';
import type { Session } from '../../session/types';

/** « 1:42 », « 0:03 ». */
export const formatDuration = (seconds: number): string =>
  formatTime(seconds * 1000, 'short', { round: 'nearest', hours: false });

export const QUALITY_WORDS: Readonly<Record<Sound['quality'], string>> = { normal: 'normale', light: 'légère' };

/** « 1:42 · 1,2 Mo · normale ». */
export const soundFacts = (s: Sound) =>
  `${formatDuration(s.durationS)} · ${formatBytes(s.bytes)} · ${QUALITY_WORDS[s.quality]}`;

export const KIND_WORDS: Readonly<Record<Sound['kind'], string>> = { ambiance: 'Ambiance', effect: 'Bruitage' };

/** « 3 sons · 2,4 Mo », « Aucun son ». */
export function soundsTotal(plan: SoundPlan): string {
  const n = plan.sounds.length;
  return n ? `${n} son${n > 1 ? 's' : ''} · ${formatBytes(soundsBytes(plan))}` : 'Aucun son';
}

/** A sound's colour on the frieze and the list: by its place in the book's list, spread round the wheel. */
export const soundColour = (plan: SoundPlan, id: string): string =>
  hueColor(
    (140 +
      137.5 *
        Math.max(
          0,
          plan.sounds.findIndex(s => s.id === id),
        )) %
      360,
  );

/** « la page 2 », « la couverture », « la quatrième de couverture ». */
export function pageWords(pages: readonly PageRef[], index: number): string {
  if (index === 0) return 'la couverture';
  if (index === pages.length - 1) return 'la quatrième de couverture';
  return `la page ${pageLabel(pages, index)}`;
}

/** What the Page tab says is heard on the page at `index`. */
export function heardLine(book: Book, index: number): string {
  const h = hearingAt(book.sound, book.pages, index);
  if (h.kind === 'none') return 'Aucune ambiance encore';
  const since = h.from === index ? ' (commence ici)' : ` (depuis ${pageWords(book.pages, h.from)})`;
  if (h.kind === 'silence') return `On n’entend rien : Silence${since}`;
  const name = book.sound.sounds.find(s => s.id === h.soundId)?.name ?? '';
  return `On entend : ${name}${since}`;
}

/** The plan changed by `change` (the model's rules), kept with the book, one step of the structure's history —
 *  `merge`: the setting a slider changes, its changes in a row one step —; false when nothing changed. */
export function editPlan(x: Session, change: (plan: SoundPlan) => SoundPlan, merge?: string): boolean {
  return changeSounds(x, change(x.s.getState().book.sound), merge);
}
