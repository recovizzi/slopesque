// The tools against the left edge (spec « Habillage de l'éditeur »): the main tools of the profile, the active one
// under the accent round that glides (Toolbar glide), a rare tool shown there while it is active, then « ⋯ »: the rare
// tools, « Voir le reste » in a composition (the rest of the project at 30 % or hidden) and the help, opening to the
// right. Everything from the registry filtered by the profile. An editor too low for the column (`room`, measured by
// tool-room.ts) moves its last main tools into « ⋯ », the active one kept in the column.
import { useState } from 'react';
import { IconButton, Menu, MenuItem, Popover, Toolbar } from '../../../../design';
import { useEditor, useEditorStore } from '../store/context';
import { optionsOf } from '../tools/options';
import { keyName, type ToolDef } from '../tools/types';
import { fold } from './tool-room';

/** A tool's icon and label from its options (Formes: the chosen shape). */
function useToolLook(tool: ToolDef) {
  const stored = useEditor(s => s.options[tool.id]);
  return tool.look?.(optionsOf({ options: { [tool.id]: stored } }, tool)) ?? { icon: tool.icon, label: tool.label };
}

function ToolButton({ tool, on }: { tool: ToolDef; on: boolean }) {
  const store = useEditorStore();
  const look = useToolLook(tool);
  return (
    <IconButton
      icon={look.icon}
      label={`${look.label} (${keyName(tool.keys[0])})`}
      tip
      pressed={on}
      onClick={() => store.getState().setTool(tool.id)}
    />
  );
}

export function ToolColumn({ tools, room = null }: { tools: readonly ToolDef[]; room?: number | null }) {
  const store = useEditorStore();
  const tool = useEditor(s => s.tool);
  const help = useEditor(s => s.profile.help);
  const rest = useEditor(s => (s.level.length ? s.rest : null));
  const [more, setMore] = useState(false);
  const main = tools.filter(t => t.group === 'main');
  const active = tools.find(t => t.id === tool);
  const { shown, folded } = fold(active?.group === 'rare' ? [...main, active] : main, tool, room);
  const rare = [...folded, ...tools.filter(t => t.group === 'rare')];
  const close = () => setMore(false);
  return (
    <Toolbar label="Outils" tone="glass" size="lg" orientation="vertical" glide className="draw-tools">
      {shown.map(t => (
        <ToolButton key={t.id} tool={t} on={t.id === tool} />
      ))}
      {(rare.length > 0 || help || rest) && (
        <Popover
          open={more}
          onClose={close}
          trigger={
            <IconButton
              icon="more"
              label="Plus d’outils"
              tip
              aria-haspopup="menu"
              aria-expanded={more}
              onClick={() => setMore(!more)}
            />
          }
        >
          <Menu side="right" label="Plus d’outils">
            {rare.map(t => (
              <MenuItem
                key={t.id}
                icon={t.icon}
                keys={keyName(t.keys[0])}
                checked={t.id === tool}
                onClick={() => (store.getState().setTool(t.id), close())}
              >
                {t.label}
              </MenuItem>
            ))}
            {rest && (
              <MenuItem
                icon={rest === 'dim' ? 'eye' : 'eyeOff'}
                checked={rest === 'dim'}
                onClick={() => (store.getState().set({ rest: rest === 'dim' ? 'hidden' : 'dim' }), close())}
              >
                Voir le reste
              </MenuItem>
            )}
            {help && (
              <MenuItem icon="info" keys="?" onClick={() => (store.getState().set({ help: 'keys' }), close())}>
                Aide et raccourcis
              </MenuItem>
            )}
          </Menu>
        </Popover>
      )}
    </Toolbar>
  );
}
