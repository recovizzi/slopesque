// The editor's store, given to its views by a React context (one store per mounted editor).
import { createContext, use } from 'react';
import { useStore } from 'zustand';
import type { DrawDocument } from '@slopesque/draw';
import { frameDoc, levelDoc, rootDoc } from './levels';
import type { EditorStore, EditorStoreState } from './store';

export const EditorContext = createContext<EditorStore | null>(null);

/** The store itself (to read it in a callback, without rendering on its changes). */
export function useEditorStore(): EditorStore {
  const store = use(EditorContext);
  if (!store) throw new Error('useEditorStore: outside a DrawEditor');
  return store;
}

/** A part of the editor's state; the view renders again when it changes. */
export const useEditor = <T>(selector: (s: EditorStoreState) => T): T => useStore(useEditorStore(), selector);

/** The whole document (the breadcrumb, the exports): store/levels.ts. */
export const useRootDoc = (): DrawDocument => useEditor(rootDoc);

/** The open level seen as a document (the strip and its timeline). */
export const useDoc = (): DrawDocument => useEditor(levelDoc);

/** The open level on its current frame, each evolving layer at its state there: what the canvas shows, what the tools
 *  and the layers panel read. */
export const useFrameDoc = (): DrawDocument => useEditor(frameDoc);
