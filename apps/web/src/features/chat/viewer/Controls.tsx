// The image viewer's controls, under the picture (openspec: add-image-viewer): on the left the zoom pill (out, in,
// « Recentrer ») and the rotation pill (a quarter turn each way, « Remettre droit »); on the right round buttons —
// « Copier l'image », « Télécharger » (its small menu: WebP as it is, PNG or GIF), « Ouvrir dans un nouvel onglet ».
// Glass: the picture zoomed or turned passes under them. Each says its name in the library's tooltip.
import {
  useState,
  type CSSProperties,
  type Dispatch,
  type KeyboardEvent,
  type RefObject,
  type SetStateAction,
} from 'react';
import { IconButton, Menu, MenuItem, Popover, Toolbar } from '../../../design';
import { copyPicture, downloadPicture, openInTab } from './actions';
import { downloadChoices, rest, step, turn, upright, type Picture, type Size, type View } from './model';
import type { Act } from './Picture';

interface ControlsProps {
  style: CSSProperties;
  pic: Picture;
  animated: boolean;
  quarter: number;
  act: Act;
  setView: Dispatch<SetStateAction<View>>;
  size: Size | null;
  link: RefObject<HTMLAnchorElement | null>;
}

export function Controls({ style, pic, animated, quarter, act, setView, size, link }: ControlsProps) {
  const [menu, setMenu] = useState(false);
  const turnBy = (dir: 1 | -1) => act((v, _, area) => (size ? turn(v, dir, size, area) : v));
  // Escape closes the menu only (handled here: the viewer, listening on the document, then leaves it)
  const escape = (e: KeyboardEvent) => {
    if (e.key !== 'Escape' || !menu) return;
    e.preventDefault();
    e.stopPropagation();
    setMenu(false);
  };
  return (
    <div className="viewer-controls" style={style}>
      <Toolbar label="Zoom" tone="glass">
        <IconButton icon="zoomOut" label="Dézoomer" tip onClick={() => act((v, f, a) => step(v, -1, f, a))} />
        <IconButton icon="zoomIn" label="Zoomer" tip onClick={() => act((v, f, a) => step(v, 1, f, a))} />
        <IconButton icon="fit" label="Recentrer" tip onClick={() => setView(rest)} />
      </Toolbar>
      <Toolbar label="Rotation" tone="glass">
        <IconButton icon="rotateLeft" label="Tourner de 90° à gauche" tip onClick={() => turnBy(-1)} />
        <IconButton icon="rotateRight" label="Tourner de 90° à droite" tip onClick={() => turnBy(1)} />
        <IconButton icon="upright" label="Remettre droit" tip onClick={() => setView(upright)} />
      </Toolbar>
      <span className="viewer-gap" />
      <IconButton
        icon="copy"
        label="Copier l'image"
        shape="round"
        tone="glass"
        tip
        onClick={() => void copyPicture(pic, quarter)}
      />
      <div className="viewer-download-wrap" onKeyDown={escape}>
        <Popover
          open={menu}
          onClose={() => setMenu(false)}
          trigger={
            <IconButton
              icon="download"
              label="Télécharger"
              shape="round"
              tone="glass"
              tip
              aria-haspopup="menu"
              aria-expanded={menu}
              onClick={() => setMenu(!menu)}
            />
          }
        >
          <Menu label="Télécharger">
            {downloadChoices(pic, animated).map(c => (
              <MenuItem
                key={c.as}
                icon="download"
                onClick={() => {
                  setMenu(false);
                  void downloadPicture(pic, c.as, link.current);
                }}
              >
                {c.label}
              </MenuItem>
            ))}
          </Menu>
        </Popover>
      </div>
      <IconButton
        icon="external"
        label="Ouvrir dans un nouvel onglet"
        shape="round"
        tone="glass"
        tip
        onClick={() => openInTab(pic)}
      />
    </div>
  );
}
