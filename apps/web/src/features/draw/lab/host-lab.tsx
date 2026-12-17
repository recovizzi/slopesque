// The drawing lab as a host would mount it (`?draw-lab&host`, add-book-app design.md § 3): a fixed page with its
// marks (bleed, trim, safe area), a section in a layer's « ⋯ », a title with a menu, an imported font, the rich text's
// plug-in — a plain box that writes the text's first line, its picture drawn on an OffscreenCanvas — for the
// screenshots of the editor's host parts. Nothing here is the book's: its parts are its own (features/book).
import { useState } from 'react';
import { createPortal } from 'react-dom';
import {
  addLayer,
  DEFAULT_PALETTE,
  emptyDocument,
  FULL_PROFILE,
  makeRich,
  makeShape,
  makeText,
  plainOfRich,
  richOfLines,
  type DrawDocument,
  type EditorProfile,
  type RichLayer,
} from '@slopesque/draw';
import { Button, MenuButton, MenuItem } from '../../../design';
import { blobId } from '../../../lib/blob-id';
import type { RunStyle } from '@slopesque/draw';
import type { DrawEditorProps, PageMarks, RichBoxProps, RichPlugin } from '../editor';

const PAGE = { width: 1240, height: 1748 };
const BLEED = 36;
const SAFE = 96;
const PT = 150 / 72;
/** The palette's colours (set in the default palette, never null there). */
const SUN = DEFAULT_PALETTE.primary ?? DEFAULT_PALETTE.recent[0] ?? '';
const INK = (DEFAULT_PALETTE.secondary ?? SUN).slice(0, 7);
const BASE: RunStyle = { font: 'andika', size: 16, colour: INK, bold: false, italic: false };

export const HOST_PROFILE: EditorProfile = {
  ...FULL_PROFILE,
  formats: ['fixed'],
  nudge: { step: 2, far: 20, unit: { name: 'px', px: 1 } },
  rich: { fit: true, valign: true },
  text: { pxPerPt: PT, size: BASE.size },
};

const MARKS: PageMarks = {
  lines: [
    { axis: 'x', at: BLEED, kind: 'trim' },
    { axis: 'x', at: PAGE.width - BLEED, kind: 'trim' },
    { axis: 'y', at: BLEED, kind: 'trim' },
    { axis: 'y', at: PAGE.height - BLEED, kind: 'trim' },
    { axis: 'x', at: SAFE, kind: 'safe' },
    { axis: 'x', at: PAGE.width - SAFE, kind: 'safe' },
    { axis: 'y', at: SAFE, kind: 'safe' },
    { axis: 'y', at: PAGE.height - SAFE, kind: 'safe' },
  ],
  zones: [
    { rect: { x: 0, y: 0, w: PAGE.width, h: BLEED }, kind: 'bleed' },
    { rect: { x: 0, y: PAGE.height - BLEED, w: PAGE.width, h: BLEED }, kind: 'bleed' },
    { rect: { x: 0, y: BLEED, w: BLEED, h: PAGE.height - 2 * BLEED }, kind: 'bleed' },
    { rect: { x: PAGE.width - BLEED, y: BLEED, w: BLEED, h: PAGE.height - 2 * BLEED }, kind: 'bleed' },
  ],
  shown: true,
  snap: true,
};

const add = (doc: DrawDocument, layer: DrawDocument['layers'][number]) => {
  const r = addLayer(doc, layer, HOST_PROFILE);
  return r.ok ? r.doc : doc;
};

/** The page: a sunny sky, a title in an imported font, a rich text pinned at the bottom. */
export function hostPage(): DrawDocument {
  let doc = emptyDocument({ format: 'fixed', background: null, animated: false, size: PAGE }, HOST_PROFILE);
  const sky = makeShape(doc, { shape: 'rect', w: PAGE.width, h: 900, strokeWidth: 0 }, { x: PAGE.width / 2, y: 450 });
  doc = add(doc, { ...sky, fill: SUN, stroke: null });
  const title = { text: 'Le Petit Nuage', font: 'book:Ma Police', size: 96, weight: 700, italic: false } as const;
  doc = add(doc, makeText(doc, { ...title, align: 'center' }, { x: PAGE.width / 2, y: 300 }));
  const lines = ['Il était une fois un petit nuage', 'qui voulait voir la mer.'].map(text => ({
    text,
    style: BASE,
    align: 'left' as const,
    leading: null,
  }));
  const rich = makeRich(doc, { w: 900, h: 320, doc: richOfLines(lines), valign: 'top' }, { x: 620, y: 1400 });
  return add(doc, { ...rich, pin: 'bottom' });
}

/** The picture of a rich text: its lines, plainly. */
async function picture(layer: RichLayer) {
  const canvas = new OffscreenCanvas(Math.max(1, Math.round(layer.w)), Math.max(1, Math.round(layer.h)));
  const ctx = canvas.getContext('2d');
  const { lines } = plainOfRich(layer.doc, BASE);
  if (ctx)
    lines.forEach((l, i) => {
      ctx.fillStyle = l.style.colour;
      ctx.font = `${l.style.size * PT * 1.6}px sans-serif`;
      ctx.fillText(l.text, 12, 60 + i * l.style.size * PT * 2.2);
    });
  const blob = await canvas.convertToBlob({ type: 'image/png' });
  return {
    id: await blobId(blob),
    blob,
    asset: { mime: blob.type, w: canvas.width, h: canvas.height, bytes: blob.size },
  };
}

/** The host's box: the text's lines, the first one written in a field; two tools in the editor's column. */
function LabBox({ layer, toolbar, onChange, close }: RichBoxProps) {
  const [text, setText] = useState(() => plainOfRich(layer.doc, BASE).lines.map(l => l.text));
  const write = (next: string[]) => {
    setText(next);
    onChange({ doc: richOfLines(next.map(t => ({ text: t, style: BASE, align: 'left', leading: null }))) });
  };
  return (
    <div className="draw-lab-box">
      {text.map((t, i) => (
        <p key={i}>{t}</p>
      ))}
      {toolbar &&
        createPortal(
          <>
            <Button size="xs" icon="plus" onClick={() => write([...text, 'Une ligne de plus.'])}>
              Ligne
            </Button>
            <Button size="xs" icon="check" onClick={close}>
              Fini
            </Button>
          </>,
          toolbar,
        )}
    </div>
  );
}

const RICH: RichPlugin = {
  Box: LabBox,
  pageName: 'Page 3',
  picture,
  key: l => JSON.stringify([l.doc, l.w, l.h, l.valign]),
  base: BASE,
};

const Title = () => (
  <MenuButton
    label="Pages"
    tone="glass"
    trigger={(open, toggle) => (
      <Button size="xs" variant="ghost" tone="glass" icon="chevronDown" aria-expanded={open} onClick={toggle}>
        Page 3
      </Button>
    )}
  >
    {close => (
      <>
        <MenuItem onClick={close}>Page 2</MenuItem>
        <MenuItem onClick={close}>Page 4</MenuItem>
      </>
    )}
  </MenuButton>
);

const FONTS = [{ family: 'Ma Police' }];

/** What the lab gives the editor as a host. */
export const hostProps = (): Partial<DrawEditorProps> => ({
  marks: MARKS,
  fonts: FONTS,
  rich: RICH,
  title: <Title />,
  onClose: undefined,
  layerMenu: () => (
    <MenuItem icon="copy" onClick={() => {}}>
      Copier sur la page suivante
    </MenuItem>
  ),
});
