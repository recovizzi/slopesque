// The tools' registry (design.md § 7): every tool of the editor, in the column's order. Adding a tool is adding its
// file (tools/<tool>.ts(x), its `ToolDef`) and one line here. What a mounting shows is this list filtered by its
// profile: the column, the « ⋯ », the keys, the help.
import type { EditorProfile, ToolId } from '@slopesque/draw';
import { penTool } from './pen';
import { pointsTool } from './points';
import { selectTool } from './select';
import { shapesTool } from './shapes';
import type { ToolDef, ToolKey } from './types';
import { handTool, zoomTool } from './view-tools';

export const TOOLS: readonly ToolDef[] = [
  selectTool,
  pointsTool,
  penTool,
  // TODO(M2): brush (B), eraser (E)
  shapesTool,
  // TODO(M2): text (T); rare: bucket (G), eyedropper (I), canvas (C), zone (K)
  handTool,
  zoomTool,
];

/** The tools this profile allows, in the registry's order. */
export const toolsFor = (profile: EditorProfile, tools: readonly ToolDef[] = TOOLS): readonly ToolDef[] =>
  tools.filter(t => profile.tools.includes(t.id));

export const toolById = (id: ToolId, tools: readonly ToolDef[] = TOOLS): ToolDef | undefined =>
  tools.find(t => t.id === id);

/** The tool (and the options) a key chooses among these tools: a letter, Maj or not; null: none. */
export function toolForKey(
  tools: readonly ToolDef[],
  key: string,
  shift: boolean,
): { tool: ToolDef; key: ToolKey<object> } | null {
  const k = key.toLowerCase();
  for (const tool of tools)
    for (const tk of tool.keys) if (tk.key === k && !!tk.shift === shift) return { tool, key: tk };
  return null;
}

/** The tool a profile starts with: Sélection, else its first tool. */
export const firstTool = (tools: readonly ToolDef[]): ToolId => (toolById('select', tools) ?? tools[0])?.id ?? 'select';
