// The shortcuts, in groups (shortcuts.ts): the keys of the tools of the registry, then the editor's.
import type { EditorProfile } from '@slopesque/draw';
import type { ToolDef } from '../tools/types';
import { shortcutGroups } from './shortcuts';

export function ShortcutList({
  profile,
  tools,
  saves,
}: {
  profile: EditorProfile;
  tools: readonly ToolDef[];
  saves: boolean;
}) {
  return shortcutGroups(profile, tools, saves).map(g => (
    <div key={g.title} className="draw-keys-group">
      <h4>{g.title}</h4>
      <dl className="draw-keys">
        {g.rows.map(r => (
          <div key={r.keys} style={{ display: 'contents' }}>
            <dt>
              <kbd>{r.keys}</kbd>
            </dt>
            <dd>{r.label}</dd>
          </div>
        ))}
      </dl>
    </div>
  ));
}
