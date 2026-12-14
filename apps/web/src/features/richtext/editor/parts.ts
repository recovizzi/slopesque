// What a mounting of the editor writes (profile.ts): its dialect and the parts it really offers (partsOf), given to
// what Tiptap renders inside it — a media's bar (« Modifier dans Dessin », « Remplacer ») — and to its bar of tools.
// DocEditor and DocBox provide it.
import { createContext, useContext } from 'react';
import type { DocDialect, DocParts } from './profile';

export interface Writing {
  dialect: DocDialect;
  parts: DocParts;
}

const WritingContext = createContext<Writing | null>(null);
export const WritingProvider = WritingContext.Provider;

/** The mounting's dialect and parts (inside its WritingProvider). */
export function useWriting(): Writing {
  const w = useContext(WritingContext);
  if (!w) throw new Error('useWriting outside a DocEditor or a DocBox');
  return w;
}
