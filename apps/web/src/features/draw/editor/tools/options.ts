// A tool's options: its defaults until changed, kept per tool for the editor's life (not in the document).
import { useEditor, useEditorStore } from '../store/context';
import type { EditorStoreState } from '../store/store';
import type { ToolDef } from './types';

/** The tool's options in a state of the store. */
export const optionsOf = <O extends object>(s: Pick<EditorStoreState, 'options'>, def: ToolDef<O>): O =>
  ({ ...def.defaults, ...s.options[def.id] }) as O;

/** The tool's options, and a setter of some of them. */
export function useToolOptions<O extends object>(def: ToolDef<O>): [O, (patch: Partial<O>) => void] {
  const store = useEditorStore();
  const stored = useEditor(s => s.options[def.id]);
  const options = { ...def.defaults, ...stored } as O;
  return [options, patch => store.getState().setOptions(def.id, patch)];
}
