// What the editor asks to pick (openspec: add-richtext-app, « Médias »): an image file, a GIF, a sticker, an emoji or a
// member to mention, next to the button that asked (the toolbar's « Insérer », a media's « Remplacer »). One at a time;
// `at`: the media to replace (its position), else inserted at the caret. Insert.tsx shows the picker.
import { create } from 'zustand';
import type { DocMediaKind } from '@slopesque/shared';

export type PickKind = DocMediaKind | 'emoji' | 'mention';
export interface Pick {
  kind: PickKind;
  anchor: HTMLElement;
  at: number | null;
}

export const usePick = create<{ pick: Pick | null }>(() => ({ pick: null }));
export const askPick = (kind: PickKind, anchor: HTMLElement, at: number | null = null) =>
  usePick.setState({ pick: { kind, anchor, at } });
export const endPick = () => usePick.setState({ pick: null });
