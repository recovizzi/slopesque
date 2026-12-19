// What a host adds to the editor (host.ts), as the editor keeps it (DrawEditor): its parts in the store, a new object
// only when one of them changes; its fonts asked for again when their list changes; each change of the chosen layers
// told to it.
import { hostFontKey } from '@slopesque/draw';
import { useEffect, useEffectEvent, useMemo } from 'react';
import { drawFonts } from '../../../fonts';
import { NO_HOST, type EditorHost, type HostFont } from './host';
import type { EditorStore } from './store/state';
import type { DrawEditorProps } from './types';

const NO_FONTS: readonly HostFont[] = [];

/** The host's parts as the store keeps them (a new object only when one of them changes). */
export function useHost(p: Pick<DrawEditorProps, 'marks' | 'layerMenu' | 'fonts' | 'rich' | 'history' | 'insert'>) {
  const { marks = null, layerMenu = null, fonts = NO_FONTS, rich = null, history = null, insert = null } = p;
  return useMemo<EditorHost>(
    () =>
      marks || layerMenu || fonts.length || rich || history || insert
        ? { marks, layerMenu, fonts, rich, history, insert }
        : NO_HOST,
    [marks, layerMenu, fonts, rich, history, insert],
  );
}

/** The host's parts followed by the store; the host's fonts asked for again when their list changes; each change of
 *  the chosen layers told to the host. */
export function useHostParts(store: EditorStore, host: EditorHost, onSelection: DrawEditorProps['onSelection']) {
  useEffect(() => {
    if (store.getState().host !== host) store.getState().set({ host });
  }, [store, host]);
  useEffect(() => {
    if (host.fonts.length) void drawFonts.refresh(host.fonts.map(f => hostFontKey(f.family)));
  }, [host.fonts]);
  const told = useEffectEvent((ids: readonly string[]) => onSelection?.(ids));
  useEffect(
    () =>
      store.subscribe((next, prev) => {
        if (next.selection !== prev.selection) told(next.selection);
      }),
    [store],
  );
}
