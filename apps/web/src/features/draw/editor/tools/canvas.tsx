// Toile et format (C; spec « Pot, pipette, toile, zone floue », « Format Libre »): the board's format — the profile's
// formats, each with its size; the content stays anchored at the centre (the model's setFormat); « Libre » keeps the
// board's size, then grows with its content (up to the profile's side) — and its background: the five backgrounds
// (transparent: a checkerboard) and « Autre… », the colour picker. It draws nothing on the canvas.
import { useState } from 'react';
import {
  BACKGROUND_NAMES,
  BACKGROUNDS,
  FORMAT_NAMES,
  formatSize,
  setBackground,
  setFormat,
  sideOf,
  type FormatKey,
  type Rgba,
} from '@slopesque/draw';
import type { ReactNode } from 'react';
import { Button, ColorPicker, Glass, Menu, MenuItem, Popover, Pressable, cls, cssVars } from '../../../../design';
import { useLevelDoc, useEditor, useEditorStore } from '../store/context';
import { OptionsMore, type OptionsProps } from './option-parts';
import { defineTool } from './types';
import { frameDoc, rootDoc } from '../store/levels';

const times = (w: number, h: number) => `${w} × ${h}`;

function FormatMenu({ compact }: OptionsProps) {
  const store = useEditorStore();
  const doc = useLevelDoc();
  const profile = useEditor(s => s.profile);
  const [open, setOpen] = useState(false);
  const side = sideOf(doc, profile);
  const { format, width, height } = doc.canvas;
  const choose = (key: FormatKey) => {
    setOpen(false);
    const s = store.getState();
    const d = rootDoc(s); // the canvas' size is the whole tree's
    s.apply(
      setFormat(d, key, s.profile, key === 'free' ? { width: d.canvas.width, height: d.canvas.height } : undefined),
      { on: 'root' },
    );
  };
  return (
    <Popover
      open={open}
      onClose={() => setOpen(false)}
      trigger={
        <Button
          tone="glass"
          variant="ghost"
          icon="crop"
          aria-haspopup="menu"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          {compact ? FORMAT_NAMES[format] : `${FORMAT_NAMES[format]} · ${times(width, height)}`}
        </Button>
      }
    >
      <Menu side="top" label="Format" className="draw-choice-menu">
        {profile.formats.map(key => {
          const size = key === 'free' ? null : formatSize(key, doc.timeline ? profile.animation : null);
          return (
            <MenuItem
              key={key}
              checked={key === format}
              keys={size ? times(size.width, size.height) : `≤ ${side}`}
              onClick={() => choose(key)}
            >
              {FORMAT_NAMES[key]}
            </MenuItem>
          );
        })}
      </Menu>
    </Popover>
  );
}

function Backgrounds() {
  const store = useEditorStore();
  const background = useLevelDoc().canvas.background;
  const [picking, setPicking] = useState(false);
  const preset = BACKGROUNDS.some(b => b.colour === background);
  const apply = (c: Rgba | null, gesture?: string) => {
    const s = store.getState();
    s.apply(setBackground(frameDoc(s), c), { gesture });
  };
  const close = () => {
    setPicking(false);
    store.getState().endGesture();
  };
  return (
    <Popover
      open={picking}
      onClose={close}
      className="draw-colours-wrap"
      trigger={
        <span className="draw-backgrounds" role="group" aria-label="Fond">
          {BACKGROUNDS.map(b => (
            <Pressable
              key={b.key}
              className={cls('draw-swatch', 'draw-background', b.colour === null && 'is-clear')}
              style={b.colour ? cssVars({ 'draw-swatch': b.colour }) : undefined}
              aria-label={BACKGROUND_NAMES[b.key]}
              aria-pressed={background === b.colour}
              data-tip={BACKGROUND_NAMES[b.key]}
              onClick={() => apply(b.colour)}
            />
          ))}
          <Pressable
            className={cls('draw-swatch', 'draw-background', 'is-other')}
            style={!preset && background ? cssVars({ 'draw-swatch': background }) : undefined}
            aria-label="Autre couleur"
            aria-pressed={!preset}
            aria-expanded={picking}
            data-tip="Autre…"
            onClick={() => (picking ? close() : setPicking(true))}
          />
        </span>
      }
    >
      {picking && (
        <Glass className="draw-picker" role="dialog" aria-label="Couleur du fond">
          <ColorPicker
            value={background ?? BACKGROUNDS[0].colour ?? ''}
            onChange={c => apply(c, 'background')}
            label="Couleur du fond"
            className="draw-picker-colours"
          />
        </Glass>
      )}
    </Popover>
  );
}

function CanvasOptions({ compact }: OptionsProps): ReactNode {
  return (
    <>
      <FormatMenu compact={compact} />
      <OptionsMore compact={compact}>{() => <Backgrounds />}</OptionsMore>
    </>
  );
}

export const canvasTool = defineTool({
  id: 'canvas',
  label: 'Toile et format',
  icon: 'crop',
  group: 'rare',
  keys: [{ key: 'c', label: 'Toile et format' }],
  defaults: {},
  engine: { kind: 'pointer', cursor: 'default' },
  Options: CanvasOptions,
  help: {
    body: (
      <>
        <p>
          Change le format de la planche (son contenu reste centré) et son fond : une couleur, transparent (le damier)
          ou « Autre… ».
        </p>
        <p>
          « Libre » s’agrandit quand le contenu dépasse un bord, jusqu’à 2048 px de côté ; à l’export, l’image est
          recadrée sur le contenu. Les autres formats gardent leur taille ; ce qui dépasse est voilé et coupé à
          l’export.
        </p>
      </>
    ),
  },
});
