// The image viewer's controls, under the picture's largest size (openspec: add-image-viewer): under its bottom left
// corner the zoom pill (out, in, « Recentrer ») and the rotation pill (a quarter turn each way, « Remettre droit »);
// under its bottom right corner round buttons — « Modifier dans Dessin » (the pencil: draw.ts, add-draw-app),
// « Copier l'image » (turned by the angle shown), « Télécharger » (its small menu: WebP as it is, PNG or GIF — a long
// animation: WebP only, a note says why) and « Ouvrir l'image… » (the link menu: the Navigateur or a new tab). Glass: the picture zoomed or turned
// passes under them. Each says its name in the library's tooltip.
import {
  useState,
  type CSSProperties,
  type Dispatch,
  type KeyboardEvent,
  type RefObject,
  type SetStateAction,
} from 'react';
import { IconButton, Menu, MenuItem, Popover, Toolbar } from '../../design';
import type { DownloadAs } from '../../lib/media-url';
import { copyPicture, downloadPicture } from './actions';
import { useLinkMenu } from '../pickers/LinkMenu';
import { downloadChoices, rest, step, turn, upright, type Picture, type Size, type View } from './model';
import type { Act } from './Picture';

interface ControlsProps {
  /** The pills' column (--x, --y) and the actions' row (--x, --y). */
  pills: CSSProperties;
  actions: CSSProperties;
  pic: Picture;
  /** The angle shown (°): the copy's. */
  angle: number;
  act: Act;
  setView: Dispatch<SetStateAction<View>>;
  size: Size | null;
  /** The downloaded file's name, given its extension. */
  name: (ext: DownloadAs) => string;
  link: RefObject<HTMLAnchorElement | null>;
  /** The Navigateur chosen for the picture's address: the viewer closes to show it. */
  onBrowser: () => void;
  /** The pencil: the picture opened in Dessin at the angle shown. */
  onDraw: () => void;
}

export function Controls(p: ControlsProps) {
  const { pills, actions, pic, angle, act, setView, size, name, link, onBrowser, onDraw } = p;
  const links = useLinkMenu(onBrowser);
  const [menu, setMenu] = useState(false);
  const turnBy = (dir: 1 | -1) => act((v, _, area) => (size ? turn(v, dir, size, area) : v));
  const { choices, note } = downloadChoices(pic);
  // Escape closes the menu only (handled here: the viewer, listening on the document, then leaves it)
  const escape = (e: KeyboardEvent) => {
    if (e.key !== 'Escape' || !menu) return;
    e.preventDefault();
    e.stopPropagation();
    setMenu(false);
  };
  return (
    <>
      <div className="viewer-pills" style={pills}>
        <Toolbar label="Zoom" tone="glass" orientation="vertical">
          <IconButton icon="zoomOut" label="Dézoomer" tip onClick={() => act((v, f, a) => step(v, -1, f, a))} />
          <IconButton icon="zoomIn" label="Zoomer" tip onClick={() => act((v, f, a) => step(v, 1, f, a))} />
          <IconButton icon="fit" label="Recentrer" tip onClick={() => setView(rest)} />
        </Toolbar>
        <Toolbar label="Rotation" tone="glass" orientation="vertical">
          <IconButton icon="rotateLeft" label="Tourner de 90° à gauche" tip onClick={() => turnBy(-1)} />
          <IconButton icon="rotateRight" label="Tourner de 90° à droite" tip onClick={() => turnBy(1)} />
          <IconButton icon="reset" label="Remettre droit" tip onClick={() => setView(upright)} />
        </Toolbar>
      </div>
      <div className="viewer-actions" style={actions}>
        <IconButton icon="pencil" label="Modifier dans Dessin" shape="round" tone="glass" tip onClick={onDraw} />
        <IconButton
          icon="copy"
          label="Copier l'image"
          shape="round"
          tone="glass"
          tip
          onClick={() => void copyPicture(pic, angle)}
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
            <Menu label="Télécharger" tone="glass">
              {choices.map(c => (
                <MenuItem
                  key={c.as}
                  icon="download"
                  onClick={() => {
                    setMenu(false);
                    void downloadPicture(pic, c.as, name, link.current);
                  }}
                >
                  {c.label}
                </MenuItem>
              ))}
              {note && (
                <>
                  <MenuItem icon="download" disabled tip={note} onClick={() => {}}>
                    GIF
                  </MenuItem>
                  <p className="viewer-menu-note" aria-hidden="true">
                    {note}
                  </p>
                </>
              )}
            </Menu>
          </Popover>
        </div>
        <IconButton
          icon="external"
          label="Ouvrir l’image dans le navigateur ou un nouvel onglet"
          shape="round"
          tone="glass"
          tip
          onClick={e => links.ask(pic.large, e.currentTarget)}
        />
        {links.menu}
      </div>
    </>
  );
}
