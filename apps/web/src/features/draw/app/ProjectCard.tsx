// A project on the home (openspec add-draw-app, « Accueil et projets »): its preview, its name, « ouvert il y a 3 j »,
// its layers, « supprimé dans 27 j » (in orange under 7 days), an « Animation » badge, and its « ⋯ » — Renommer,
// Dupliquer, Supprimer. A click opens it.
import { useState } from 'react';
import { Badge, Icon, IconButton, Menu, MenuItem, Popover, Pressable, cls } from '../../../design';
import { deletion, layersLabel, openedAgo } from './model';
import type { ListedProject } from './useProjectList';

export type CardAction = 'rename' | 'duplicate' | 'delete';

export interface ProjectCardProps {
  project: ListedProject;
  now: number;
  onOpen: () => void;
  onAction: (a: CardAction) => void;
}

export function ProjectCard({ project: p, now, onOpen, onAction }: ProjectCardProps) {
  const [menu, setMenu] = useState(false);
  const gone = deletion(p, now);
  const act = (a: CardAction) => {
    setMenu(false);
    onAction(a);
  };
  return (
    <li className="dw-project">
      <Pressable className="dw-project-open" onClick={onOpen}>
        <span className="dw-project-pic">{p.url ? <img src={p.url} alt="" /> : <Icon name="palette" size={28} />}</span>
        <span className="dw-project-body">
          <b>{p.name}</b>
          <span>
            {openedAgo(p.openedAt, now)} · {layersLabel(p.layers)}
          </span>
          <span className={cls(gone.soon && 'is-soon')}>{gone.text}</span>
        </span>
      </Pressable>
      {p.animated && (
        <Badge tone="neutral" size="xs" className="dw-project-tag">
          Animation
        </Badge>
      )}
      <Popover
        open={menu}
        onClose={() => setMenu(false)}
        className="dw-project-more"
        trigger={
          <IconButton
            icon="more"
            size="sm"
            label={`Actions : ${p.name}`}
            tip
            aria-haspopup="menu"
            aria-expanded={menu}
            onClick={() => setMenu(!menu)}
          />
        }
      >
        <Menu side="bottom" label={p.name}>
          <MenuItem icon="pencil" onClick={() => act('rename')}>
            Renommer
          </MenuItem>
          <MenuItem icon="copy" onClick={() => act('duplicate')}>
            Dupliquer
          </MenuItem>
          <MenuItem icon="trash" onClick={() => act('delete')}>
            Supprimer
          </MenuItem>
        </Menu>
      </Popover>
    </li>
  );
}
