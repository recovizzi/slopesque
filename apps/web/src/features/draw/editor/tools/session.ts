// The active tool's session on the canvas (DrawEditor): the engine's pointer events go to the tool chosen, or end the
// rich text's writing; what each tool keeps in line while the profile has it (`ToolDef.attach`).
import { useEffect, useRef } from 'react';
import type { EditorStore } from '../store/state';
import { useEditor } from '../store/context';
import { closeRich } from '../rich/session';
import { toolContext } from './context';
import { toolById } from './registry';
import type { PointerTool, ToolDef } from './types';

/** The active tool's session on the engine's pointer events, made again when the tool or the engine changes. */
export function useToolSession(store: EditorStore, tools: readonly ToolDef[]) {
  const engine = useEditor(s => s.engine);
  const tool = useEditor(s => s.tool);
  const writing = useEditor(s => s.writingRich !== null);
  const session = useRef<PointerTool | null>(null);
  useEffect(() => {
    const def = toolById(tool, tools);
    if (!engine || !def) return;
    if (writing) {
      // a rich text written: the canvas chooses nothing, a click beside the box ends the writing
      engine.mode({ kind: 'pointer', cursor: 'default' });
      return engine.on({ pointer: e => void (e.type === 'down' && closeRich(store)) });
    }
    engine.mode(def.engine);
    const s = def.pointer?.(toolContext(store, def, engine));
    session.current = s ?? null;
    const off = s && engine.on({ pointer: e => s[e.type](e) });
    return () => {
      s?.cancel?.();
      off?.();
      session.current = null;
    };
  }, [engine, tool, tools, store, writing]);
  // what a tool keeps in line while the profile has it, whichever tool is active (`ToolDef.attach`)
  useEffect(() => {
    if (!engine) return;
    const off = tools.map(def => def.attach?.(store, engine));
    return () => off.forEach(f => f?.());
  }, [engine, tools, store]);
  return session;
}
