// What an editor asks to pick (openspec: add-richtext-app, « Médias »): a GIF, a sticker or an emoji, next to the
// button that asked (the toolbar's « Insérer »), or what replaces a media (`replace`: the choice of an image, a GIF, a
// sticker, under its « Remplacer »). One at a time per editor — the state is the editor's own (`PicksProvider`, mounted
// by DocEditor around its tools, its page and Insert.tsx), so two editors never answer each other. `at`: the media to
// replace (its position), else inserted at the caret. Insert.tsx shows the picker.
import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import type { DocMediaKind } from '@slopesque/shared';

export type PickKind = Exclude<DocMediaKind, 'image'> | 'emoji' | 'replace';
export interface Pick {
  kind: PickKind;
  anchor: HTMLElement;
  at: number | null;
}
export interface Picks {
  pick: Pick | null;
  ask: (kind: PickKind, anchor: HTMLElement, at?: number | null) => void;
  end: () => void;
}

const PicksContext = createContext<Picks | null>(null);

export function PicksProvider({ children }: { children: ReactNode }) {
  const [pick, setPick] = useState<Pick | null>(null);
  const value = useMemo<Picks>(
    () => ({ pick, ask: (kind, anchor, at = null) => setPick({ kind, anchor, at }), end: () => setPick(null) }),
    [pick],
  );
  return <PicksContext.Provider value={value}>{children}</PicksContext.Provider>;
}

/** The editor's picks (inside its PicksProvider). */
export function usePicks(): Picks {
  const picks = useContext(PicksContext);
  if (!picks) throw new Error('usePicks outside a PicksProvider');
  return picks;
}
