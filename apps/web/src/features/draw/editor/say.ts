// What the editor says to its host (DrawEditorProps.onMessage: a file refused), for the parts deep in its overlay that
// bring files (« Insérer »): the editor's view gives it, the host's callback of the moment.
import { createContext, use } from 'react';
import type { EditorMessage } from './types';

export const SayContext = createContext<(message: EditorMessage) => void>(() => {});

/** The editor's way to say a word to its host. */
export const useSay = () => use(SayContext);
