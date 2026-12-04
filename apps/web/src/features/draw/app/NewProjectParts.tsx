// The parts of the creation window (NewProject.tsx): the formats drawn at their ratio, the backgrounds' swatches (and
// « Autre… », the colour picker), the preview of the canvas with the picture in it. Their colours are the model's data
// (BACKGROUNDS) or the one chosen, given to the sheet as custom properties, never written in it.
import { useState } from 'react';
import {
  BACKGROUND_NAMES,
  BACKGROUNDS,
  FORMAT_NAMES,
  QUICK_SWATCHES,
  type FormatKey,
  type Rgba,
  type Size,
} from '@slopesque/draw';
import { Choice, ColorPicker, Pressable, cls, cssVars } from '../../../design';
import { preview } from './model';
import type { Picture } from './picture';

const TILE = 40,
  BOARD = 120;

export interface FormatTile {
  key: FormatKey;
  size: Size;
  note: string;
}

/** The formats, each one drawn at its ratio (« Libre » dashed), the chosen one pressed. */
export function Formats({
  tiles,
  value,
  onChange,
}: {
  tiles: FormatTile[];
  value: FormatKey;
  onChange: (k: FormatKey) => void;
}) {
  return (
    <div className="dw-formats" role="group" aria-label="Format">
      {tiles.map(t => {
        const { board } = preview(t.size, TILE, null);
        return (
          <Choice
            key={t.key}
            layout="tile"
            className="dw-format"
            selected={t.key === value}
            title={FORMAT_NAMES[t.key]}
            help={t.note}
            media={
              <span
                className={cls('dw-format-shape', t.key === 'free' && 'is-free')}
                style={cssVars({ w: `${board.width}px`, h: `${board.height}px` })}
              />
            }
            onClick={() => onChange(t.key)}
          />
        );
      })}
    </div>
  );
}

/** « Autre… » starts from the quick colours' grey: a colour none of the backgrounds is. */
const OTHER_START: Rgba = QUICK_SWATCHES[2];
const isPreset = (c: Rgba | null) => BACKGROUNDS.some(b => b.colour === c);

/** The backgrounds: five swatches (transparent: a checkerboard) and « Autre… », the colour picker shown under them. */
export function Backgrounds({ value, onChange }: { value: Rgba | null; onChange: (c: Rgba | null) => void }) {
  const [picking, setPicking] = useState(!isPreset(value));
  const other = picking ? (value ?? OTHER_START) : null;
  return (
    <>
      <div className="dw-backgrounds" role="group" aria-label="Fond">
        {BACKGROUNDS.map(b => (
          <Pressable
            key={b.key}
            className={cls('dw-swatch', b.colour === null && 'is-clear')}
            style={b.colour ? cssVars({ swatch: b.colour }) : undefined}
            aria-label={BACKGROUND_NAMES[b.key]}
            data-tip={BACKGROUND_NAMES[b.key]}
            aria-pressed={!picking && value === b.colour}
            onClick={() => {
              setPicking(false);
              onChange(b.colour);
            }}
          />
        ))}
        <Pressable
          className={cls('dw-swatch', 'is-other')}
          style={other ? cssVars({ swatch: other }) : undefined}
          aria-label="Autre couleur"
          data-tip="Autre…"
          aria-pressed={other !== null}
          onClick={() => {
            setPicking(true);
            if (isPreset(value)) onChange(OTHER_START);
          }}
        >
          {!other && '…'}
        </Pressable>
      </div>
      {other && <ColorPicker className="dw-other" value={other} onChange={onChange} label="Couleur du fond" />}
    </>
  );
}

/** The canvas as it will be: its background (a checkerboard: none), the picture in it, and its size line. */
export function Preview({
  canvas,
  background,
  picture,
  line,
}: {
  canvas: Size;
  background: Rgba | null;
  picture: Picture | null;
  line: { name: string; size: string };
}) {
  const p = preview(canvas, BOARD, picture);
  return (
    <div className="dw-new-preview">
      <span className="dw-new-stage">
        <span
          className={cls('dw-new-board', background === null && 'is-clear')}
          style={cssVars({ w: `${p.board.width}px`, h: `${p.board.height}px`, bg: background })}
        >
          {picture && p.picture && (
            <img
              src={picture.url}
              alt=""
              style={cssVars({
                pw: `${p.picture.width}px`,
                ph: `${p.picture.height}px`,
                rot: `${p.picture.rotation}deg`,
              })}
            />
          )}
        </span>
      </span>
      <span className="dw-new-now">
        <b>{line.name}</b>
        <span>{line.size}</span>
      </span>
    </div>
  );
}
