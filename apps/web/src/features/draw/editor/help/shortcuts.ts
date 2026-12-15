// The shortcuts the help lists, from what the editor does with a key: the tools' keys come from the registry (filtered
// by the profile), the others from the keymap's rows (keymap.ts: the profile's part a row needs, `when`, and its words
// when they depend on it, the arrows' step; Ctrl+S only when the host saves, `saves`).
import type { EditorProfile } from '@slopesque/draw';
import { KEYMAP, type Words } from '../keymap';
import { keyName, type ToolDef } from '../tools/types';

export interface ShortcutGroup {
  title: string;
  rows: readonly { keys: string; label: string }[];
}

const said = (w: Words, p: EditorProfile) => (typeof w === 'string' ? w : w(p));

/** The groups of the shortcuts this profile and these tools have (`saves`: the host saves on Ctrl+S): the tools
 *  first (one row per key). */
export function shortcutGroups(
  profile: EditorProfile,
  tools: readonly ToolDef[],
  saves = false,
): readonly ShortcutGroup[] {
  const groups: ShortcutGroup[] = [
    { title: 'Outils', rows: tools.flatMap(t => t.keys.map(k => ({ keys: keyName(k), label: k.label }))) },
  ];
  for (const g of KEYMAP) {
    const rows = g.rows
      .filter(r => (r.when?.(profile) ?? true) && (saves || !r.saves))
      .map(({ keys, label }) => ({ keys: said(keys, profile), label: said(label, profile) }));
    if (rows.length) groups.push({ title: g.title, rows });
  }
  return groups.filter(g => g.rows.length);
}
