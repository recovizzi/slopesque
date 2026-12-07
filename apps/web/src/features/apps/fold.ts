// The left drawer (the players, the chat beside an app) open or not, the shell's state (app/App.tsx). An app that asks
// for room (registry.ts `foldChatBelow`) folds it when it shows in a narrower panel; reopened while that app is shown,
// the drawer is not folded again for it until it closes. The other apps, and the way back to the room, leave it as it
// was (openspec add-draw-app, « Volet replié pour une application qui demande de la place », design decision 12).
import { useState } from 'react';
import { findApp } from './catalog';
import { useApps } from './store';

/** Whether showing `app` in a panel `width` px wide folds the drawer. */
export function foldsChat(app: string | null, width: number) {
  const below = app ? findApp(app)?.foldChatBelow : undefined;
  return below !== undefined && width < below;
}

/** One opening of an app (`id@at`): the drawer kept open for it lasts until it closes. */
const openingOf = (id: string, at: number) => `${id}@${at}`;

/** The left drawer's state, as useState gives it; `shown`: the app on the stage (null: the room). */
export function useLeftDrawer(shown: string | null): [boolean, (open: boolean) => void] {
  const [open, setOpen] = useState(() => innerWidth >= 640);
  const [was, setWas] = useState<string | null>(null);
  // the openings of apps the drawer was reopened for, while they were shown
  const [kept, setKept] = useState<readonly string[]>([]);
  const opening = useApps(s => {
    const o = shown === null ? undefined : s.open.find(x => x.id === shown);
    return o ? openingOf(o.id, o.at) : null;
  });
  if (shown !== was) {
    // an app shown: the drawer folded for it in a narrow panel (during the render: the shell's own state)
    setWas(shown);
    if (open && opening && !kept.includes(opening) && foldsChat(shown, innerWidth)) setOpen(false);
  }
  const set = (on: boolean) => {
    if (on && !open && opening && findApp(shown ?? '')?.foldChatBelow !== undefined) {
      const live = new Set(useApps.getState().open.map(o => openingOf(o.id, o.at)));
      setKept(k => [...k.filter(x => live.has(x) && x !== opening), opening]);
    }
    setOpen(on);
  };
  return [open, set];
}
