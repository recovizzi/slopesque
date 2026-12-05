// The strip's actions (spec draw-app « Animation : la frise »; animation.md § 2.4), one rule: every action applies to
// the strip's scope (anim/scope.ts) — the model's operation (packages/draw anim/) on its frames, one step of the history, a
// refusal said by the limit note. Then the selection where the person expects it: a new frame, or the copies, become
// the current one and the selection; what went is followed by anim/follow.ts. Also the playhead's moves (a click, « , »
// « . », Début, Fin, the scrub) and the playback's switch.
import {
  addFrame,
  boomerangFrames,
  changeSpeed,
  deleteFrames,
  duplicateFrames,
  everyOtherFrame,
  framesOf,
  keepFrames,
  reverseFrames,
  setDelays,
  stepFrame,
  type DrawDocument,
  type Id,
} from '@slopesque/draw';
import type { IconName } from '../../../../design';
import type { EditorStore } from '../store/store';
import { rememberReapply, scoped } from './reapply';
import { clickFrame, framesWords } from './selection';

export type FrameAction = 'add' | 'duplicate' | 'boomerang' | 'reverse' | 'everyOther' | 'keep' | 'delete';

/** An entry of the strip's « ⋯ »: its words (with the scope), its icon, why it can't be done now (null: it can); the
 *  ones of the « Ordre » group say so. */
export interface FrameEntry {
  action: FrameAction;
  group: 'order' | null;
  label: string;
  icon: IconName;
  reason: string | null;
}

const TWO = '2 images au moins';
const EVERY = 'Toutes sont choisies';

/** The « ⋯ » of the strip for these frames (the scope's; « Durée… » is its own entry: anim/DelayWindow.tsx), in the
 *  order of the menu: the actions, the « Ordre » group, then « Garder seulement… » and « Supprimer… ». */
export function frameEntries(doc: DrawDocument, ids: readonly Id[]): FrameEntry[] {
  const all = ids.length === framesOf(doc).length;
  const words = framesWords(doc, ids);
  const back = ids.length - 1 - (all ? 1 : 0);
  const entry = (
    action: FrameAction,
    label: string,
    icon: IconName,
    reason: string | false = false,
    group: FrameEntry['group'] = null,
  ): FrameEntry => ({ action, group, label, icon, reason: reason || null });
  return [
    entry('add', 'Ajouter une image', 'plus'),
    entry('duplicate', `Dupliquer ${words}`, 'copy'),
    entry('reverse', `Inverser ${words}`, 'reverse', ids.length < 2 && TWO, 'order'),
    entry('boomerang', 'Aller-retour', 'swap', back < 1 && (all ? '3 images au moins' : TWO), 'order'),
    entry('everyOther', 'Une image sur deux', 'split', ids.length < 2 && TWO, 'order'),
    entry('keep', `Garder seulement ${words}`, 'crop', all && EVERY),
    entry('delete', `Supprimer ${words}`, 'trash', all && 'Une image reste toujours'),
  ];
}

/** Frames that became the current one and the selection (the first is the current one). */
function chooseNew(store: EditorStore, ids: readonly Id[]) {
  if (ids.length) store.getState().set({ frame: ids[0], frameKeys: { a: ids[0], b: ids[ids.length - 1] } });
}

export function runFrameAction(store: EditorStore, action: FrameAction): void {
  const s = store.getState();
  const doc = s.history.present.doc;
  const ids = scoped(store);
  switch (action) {
    case 'add': {
      const r = addFrame(doc, s.frame ?? '', s.profile);
      if (s.apply(r) && r.ok) chooseNew(store, r.ids);
      return;
    }
    case 'duplicate': {
      const r = duplicateFrames(doc, ids, s.profile);
      if (s.apply(r) && r.ok) chooseNew(store, r.ids);
      return;
    }
    case 'boomerang':
      return void s.apply(boomerangFrames(doc, ids, s.profile));
    case 'reverse':
      return void s.apply(reverseFrames(doc, ids));
    case 'everyOther':
      return void s.apply(everyOtherFrame(doc, ids, s.profile));
    case 'keep':
      return void s.apply(keepFrames(doc, ids));
    case 'delete':
      return void s.apply(deleteFrames(doc, ids));
  }
}

/** « Durée… »: one delay for the scope's frames (ms; the model rounds it), offered again on the frames it missed. */
export function setScopeDelay(store: EditorStore, ms: number) {
  const s = store.getState();
  const ids = scoped(store);
  const next = setDelays(s.history.present.doc, ids, ms, s.profile);
  if (!s.apply(next)) return false;
  const set = framesOf(store.getState().history.present.doc).find(f => f.id === ids[0]);
  if (set) rememberReapply(store, { kind: 'delay', ms: set.ms, frames: ids });
  return true;
}

/** Vitesse ×2 (`speed` 2) or ×0,5 on the scope's frames. */
export function setScopeSpeed(store: EditorStore, speed: number) {
  const s = store.getState();
  return s.apply(changeSpeed(s.history.present.doc, scoped(store), speed, s.profile));
}

/** A frame chosen on the strip (a click, the scrub; Maj: the span to it). */
export const pickFrame = (store: EditorStore, id: Id, shift = false) =>
  store.getState().set(clickFrame(store.getState(), id, shift));

/** Lecture / pause (an animation of one frame does not play). */
export function togglePlay(store: EditorStore) {
  const s = store.getState();
  s.set({ playing: !s.playing && framesOf(s.history.present.doc).length > 1 });
}

export type FrameCommand = 'play' | 'prev' | 'next' | 'first' | 'last';

/** A key of the strip (Entrée, « , », « . », Début, Fin); false in a still document (the key goes on). */
export function runFrameCommand(store: EditorStore, c: FrameCommand): boolean {
  const s = store.getState();
  const frames = framesOf(s.history.present.doc);
  if (!frames.length || !s.frame) return false;
  if (c === 'play') togglePlay(store);
  else {
    const to =
      c === 'first'
        ? frames[0].id
        : c === 'last'
          ? frames[frames.length - 1].id
          : stepFrame(s.history.present.doc, s.frame, c === 'next' ? 1 : -1);
    if (to) pickFrame(store, to);
  }
  return true;
}
