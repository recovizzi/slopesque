// What the editor asks to pick (openspec: add-richtext-app, « Médias »): a GIF, a sticker or an emoji, next to the
// button that asked (the toolbar's « Insérer »), or what replaces a media (`replace`: the choice of an image, a GIF, a
// sticker, under its « Remplacer »). One at a time; `at`: the media to replace (its position), else inserted at the
// caret. Insert.tsx shows the picker.
import { create } from 'zustand';
import type { DocMediaKind } from '@slopesque/shared';

export type PickKind = Exclude<DocMediaKind, 'image'> | 'emoji' | 'replace';
export interface Pick {
  kind: PickKind;
  anchor: HTMLElement;
  at: number | null;
}

export const usePick = create<{ pick: Pick | null }>(() => ({ pick: null }));
export const askPick = (kind: PickKind, anchor: HTMLElement, at: number | null = null) =>
  usePick.setState({ pick: { kind, anchor, at } });
export const endPick = () => usePick.setState({ pick: null });
