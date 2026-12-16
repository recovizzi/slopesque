// The tools' registry (design.md § 7): every tool of the editor, in the column's order. Adding a tool is adding its
// file (tools/<tool>.ts(x), its `ToolDef`) and one line here. What a mounting shows is this list filtered by its
// profile: the column, the « ⋯ », the keys, the help.
import type { EditorProfile, ToolId } from '@slopesque/draw';
import { penTool } from './pen';
import { pointsTool } from './points';
import { brushTool } from './brush';
import { bucketTool } from './bucket';
import { canvasTool } from './canvas';
import { eraserTool } from './eraser';
import { eyedropperTool } from './eyedropper';
import { insertTool } from './insert';
import { selectTool } from './select';
import { shapesTool } from './shapes';
import { textTool } from './text';
import type { ToolDef, ToolKey } from './types';
import { handTool, zoomTool } from './view-tools';
import { zoneTool } from './zone';

export const TOOLS: readonly ToolDef[] = [
  selectTool,
  pointsTool,
  penTool,
  brushTool,
  eraserTool,
  shapesTool,
  textTool,
  insertTool,
  bucketTool,
  eyedropperTool,
  canvasTool,
  zoneTool,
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
