// Texte (T; spec « Texte et polices »): a click on the canvas writes a new point text there, in place; a drag draws a
// text box (text-session.ts) — both in the engine's text mode, with its writer (fabric/text.ts), in the secondary
// colour (else the primary, else black); a click on a text writes it again (a double click with Sélection too);
// leaving the writing is one operation (writing.ts). Past the profile's layer limit, nothing is written: the limit's
// message. Its options — the font (the list shows each name in its own font, the handwritten ones first, then the
// host's: host.ts `HostFont`, a book's own, listed last), the size in points (the rich text's unit: the profile's
// `text.pxPerPt` turns it into document px; a chosen text shows the size it is drawn at, its scale included, to the
// half point), bold, italic, the alignment and beside it a box's vertical one — are the next texts' and, changed, the
// chosen texts' too (each one anchored where it reads from: the model's styleTexts, measured with the fonts). The
// options bar loads the sixteen fonts and the host's.
import { Fragment, useEffect, useState, type ReactNode } from 'react';
import {
  FONT_KEYS,
  styleTexts,
  TEXT_PT,
  type TextFont,
  type TextLayer,
  type TextPatch,
  type VAlign,
} from '@slopesque/draw';
import { IconButton, RichSelect, type RichOption } from '../../../../design';
import { EASY_FONTS, FONTS, fontLabel, fontStack } from '../fonts/families';
import type { HostFont } from '../host';
import { loadFonts } from '../fonts/load';
import { currentMeasure } from '../fonts/measure';
import { useFrameDoc, useEditor, useEditorStore } from '../store/context';
import { frameDoc } from '../store/levels';
import { OptionChoice, OptionSlider, type OptionsProps } from './option-parts';
import { useToolOptions } from './options';
import { textSession, type TextOptions } from './text-session';
import { defineTool, type ToolDef } from './types';

export type { TextOptions } from './text-session';

const BOLD = 700;
const REGULAR = 400;

/** The model's style of these options, but the size (points, turned into px per text). */
const styleOf = (o: Partial<TextOptions>): Omit<TextPatch, 'text'> => ({
  ...(o.font !== undefined && { font: o.font }),
  ...(o.bold !== undefined && { weight: o.bold ? BOLD : REGULAR }),
  ...(o.italic !== undefined && { italic: o.italic }),
  ...(o.align !== undefined && { align: o.align }),
  ...(o.valign !== undefined && { valign: o.valign }),
});

/** A text's size in points, as it is drawn (its scale included). */
const pointsOf = (l: TextLayer, pxPerPt: number) => (l.size * Math.abs(l.t.scaleY)) / pxPerPt;

/** A text's style, as the options show it (its size to the half point; a point text's place: the tool's). */
const optionsOf = (l: TextLayer, pxPerPt: number, valign: VAlign): TextOptions & { size: number } => ({
  font: l.font,
  size: Math.round(pointsOf(l, pxPerPt) * 2) / 2,
  bold: l.weight >= 600,
  italic: l.italic,
  align: l.align,
  valign: l.box?.valign ?? valign,
});

const ALIGNS = [
  { value: 'left', icon: 'alignLeft', label: 'À gauche' },
  { value: 'center', icon: 'alignCenter', label: 'Centré' },
  { value: 'right', icon: 'alignRight', label: 'À droite' },
] as const;

const VALIGNS = [
  { value: 'top', icon: 'valignTop', label: 'En haut' },
  { value: 'center', icon: 'valignMiddle', label: 'Au milieu' },
  { value: 'bottom', icon: 'valignBottom', label: 'En bas' },
] as const;

const fontName = (key: TextFont, className: string) => (
  <span className={className} style={{ fontFamily: fontStack(key) }}>
    {fontLabel(key)}
  </span>
);

const FONT_OPTIONS: RichOption<TextFont>[] = FONTS.map(f => ({
  id: f.key,
  label: f.label,
  group: f.handwritten ? 'Écriture à la main' : EASY_FONTS.has(f.key) ? 'Faciles à lire' : 'Classiques',
  node: (
    <span className="draw-font-row">
      {fontName(f.key, 'draw-font-name')}
      <span className="draw-font-kind">{f.kind}</span>
    </span>
  ),
}));

/** A host's fonts in the list, after the bundled ones. */
const hostOptions = (fonts: readonly HostFont[]): RichOption<TextFont>[] =>
  fonts.map(f => {
    const key: TextFont = `book:${f.family}`;
    return { id: key, label: f.family, group: 'Polices importées', node: fontName(key, 'draw-font-name') };
  });
/** The keys of a host's fonts. */
const hostKeys = (fonts: readonly HostFont[]): TextFont[] => fonts.map(f => `book:${f.family}` as const);

function TextOptionsBar({ compact }: OptionsProps): ReactNode {
  const store = useEditorStore();
  const doc = useFrameDoc();
  const selection = useEditor(s => s.selection);
  const text = useEditor(s => s.profile.text);
  const [options, set] = useToolOptions(textTool);
  const [more, setMore] = useState(false);
  const host = useEditor(s => s.host.fonts);
  useEffect(() => void loadFonts([...FONT_KEYS, ...hostKeys(host)]), [host]);
  const chosen = doc.layers.find((l): l is TextLayer => l.kind === 'text' && selection.includes(l.id));
  const o = chosen ? optionsOf(chosen, text.pxPerPt, options.valign) : { ...options, size: options.size ?? text.size };
  /** The next texts' style, and the chosen texts' (a slider dragged: one step); a size in points becomes each
   *  text's px, its scale taken out. */
  const change = (patch: Partial<TextOptions>, gesture?: string) => {
    set(patch);
    const s = store.getState();
    let next = styleTexts(frameDoc(s), s.selection, styleOf(patch), currentMeasure());
    if (patch.size != null)
      for (const l of next.layers)
        if (l.kind === 'text' && s.selection.includes(l.id)) {
          const size = (patch.size * text.pxPerPt) / Math.abs(l.t.scaleY || 1);
          next = styleTexts(next, [l.id], { size }, currentMeasure());
        }
    if (next !== frameDoc(s)) s.apply(next, { gesture });
  };
  const all = !compact || more;
  return (
    <>
      <span className="draw-font-pick">
        <RichSelect
          label="Police"
          value={o.font}
          options={host.length ? [...FONT_OPTIONS, ...hostOptions(host)] : FONT_OPTIONS}
          onChange={font => change({ font })}
          face={fontName(o.font, 'draw-font-face')}
          wide
        />
      </span>
      {compact && (
        <IconButton
          size="sm"
          icon={more ? 'chevronLeft' : 'more'}
          label={more ? 'Moins' : 'Plus de réglages'}
          tip
          onClick={() => setMore(!more)}
        />
      )}
      {all && (
        <>
          <OptionSlider
            label="Taille"
            value={o.size}
            min={TEXT_PT.min}
            max={TEXT_PT.max}
            unit=" pt"
            step={0.5}
            compact={compact}
            onChange={size => change({ size }, 'text-size')}
          />
          <span className="draw-option">
            <IconButton
              size="sm"
              icon="bold"
              label="Gras"
              tip
              pressed={o.bold}
              onClick={() => change({ bold: !o.bold })}
            />
            <IconButton
              size="sm"
              icon="italic"
              label="Italique"
              tip
              pressed={o.italic}
              onClick={() => change({ italic: !o.italic })}
            />
          </span>
          <span className="draw-option">
            <OptionChoice
              label="Alignement"
              value={o.align}
              choices={ALIGNS}
              compact
              onChange={align => change({ align })}
            />
            <OptionChoice
              label="Alignement vertical"
              value={o.valign}
              choices={VALIGNS}
              compact
              onChange={valign => change({ valign })}
            />
          </span>
        </>
      )}
    </>
  );
}

export const textTool: ToolDef<TextOptions> = defineTool<TextOptions>({
  id: 'text',
  label: 'Texte',
  icon: 'textTool',
  group: 'main',
  keys: [{ key: 't', label: 'Texte' }],
  defaults: { font: 'caveat', size: null, bold: false, italic: false, align: 'left', valign: 'top' },
  engine: { kind: 'text' },
  pointer: textSession,
  Options: TextOptionsBar,
  help: {
    body: (
      <>
        <p>
          Un clic pose un texte et l’écrit sur place, à la couleur secondaire. Glisser trace une zone : le texte y va à
          la ligne ; agrandir la zone ne grossit jamais le texte, une zone pleine le réduit, et « Accepter la taille
          réduite » garde la taille réduite. Entrée va à la ligne ; Échap ou un clic à côté le termine, un texte vide
          disparaît. Un clic sur un texte le réécrit, comme un double-clic avec la Sélection.
        </p>
        <p>
          La police, la taille (en points, comme dans le Texte riche), le gras, l’italique, l’alignement et, dans une
          zone, l’alignement vertical valent pour les textes suivants et pour le texte choisi. Les seize polices, les
          manuscrites en tête, sont libres ; leurs licences :{' '}
          {FONTS.map((f, i) => (
            <Fragment key={f.key}>
              {i > 0 && ', '}
              <a className="draw-help-licence" href={f.licence} target="_blank" rel="noreferrer" title={f.licenceName}>
                {f.label}
              </a>
            </Fragment>
          ))}
          .
        </p>
      </>
    ),
  },
});
