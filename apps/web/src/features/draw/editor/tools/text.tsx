// Texte (T; spec « Texte et polices »): a click on the canvas writes a new text there, in place (the engine's text
// mode and its writer: fabric/text.ts), in the secondary colour — else the primary, else black — (the model's makeText); a click on a text writes it
// again (a double click with Sélection too); leaving the writing is one operation (writing.ts). Past the profile's
// layer limit, nothing is written: the limit's message. Its options — the font (the list shows each name in its own
// font, the handwritten ones first), the size, bold, italic, the alignment — are the next texts' and, changed, the
// chosen texts' too (each one anchored where it reads from: the model's styleTexts, measured with the fonts). The
// options bar loads the sixteen fonts, and the host's (host.ts `HostFont`: a book's own, listed last).
import { Fragment, useEffect, useState, type ReactNode } from 'react';
import { FONT_KEYS, makeText, styleTexts, type TextFont, type TextLayer, type TextStyle } from '@slopesque/draw';
import { IconButton, RichSelect, type RichOption } from '../../../../design';
import { EASY_FONTS, FONTS, fontLabel, fontStack } from '../fonts/families';
import type { HostFont } from '../host';
import { loadFonts } from '../fonts/load';
import { currentMeasure } from '../fonts/measure';
import { useFrameDoc, useEditor, useEditorStore } from '../store/context';
import { OptionChoice, OptionSlider, type OptionsProps } from './option-parts';
import { useToolOptions } from './options';
import { defineTool, type PointerTool, type ToolContext, type ToolDef } from './types';
import { frameDoc } from '../store/levels';

export interface TextOptions {
  font: TextFont;
  size: number;
  bold: boolean;
  italic: boolean;
  align: TextLayer['align'];
}

const BOLD = 700;
const REGULAR = 400;
const SIZE = { min: 8, max: 300 };

/** The model's style of these options. */
export const styleOf = (o: Partial<TextOptions>): Partial<TextStyle> => ({
  ...(o.font !== undefined && { font: o.font }),
  ...(o.size !== undefined && { size: o.size }),
  ...(o.bold !== undefined && { weight: o.bold ? BOLD : REGULAR }),
  ...(o.italic !== undefined && { italic: o.italic }),
  ...(o.align !== undefined && { align: o.align }),
});

/** A text's style, as the options show it. */
const optionsOf = (l: TextLayer): TextOptions => ({
  font: l.font,
  size: Math.round(l.size),
  bold: l.weight >= 600,
  italic: l.italic,
  align: l.align,
});

/** A click away from any text (the engine keeps those for itself): a new text there, written at once. */
function textSession(ctx: ToolContext<TextOptions>): PointerTool {
  return {
    down() {},
    move() {},
    up(e) {
      if (ctx.refuseFull('text')) return;
      const doc = ctx.doc();
      const o = ctx.options();
      const style = { font: o.font, size: o.size, weight: o.bold ? BOLD : REGULAR, italic: o.italic, align: o.align };
      ctx.write(makeText(doc, { text: '', ...style }, { x: e.p.x, y: e.p.y }));
    },
  };
}

const ALIGNS = [
  { value: 'left', icon: 'alignLeft', label: 'À gauche' },
  { value: 'center', icon: 'alignCenter', label: 'Centré' },
  { value: 'right', icon: 'alignRight', label: 'À droite' },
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
  const [options, set] = useToolOptions(textTool);
  const [more, setMore] = useState(false);
  const host = useEditor(s => s.host.fonts);
  useEffect(() => void loadFonts([...FONT_KEYS, ...hostKeys(host)]), [host]);
  const chosen = doc.layers.find((l): l is TextLayer => l.kind === 'text' && selection.includes(l.id));
  const o = chosen ? optionsOf(chosen) : options;
  /** The next texts' style, and the chosen texts' (a slider dragged: one step). */
  const change = (patch: Partial<TextOptions>, gesture?: string) => {
    set(patch);
    const s = store.getState();
    const next = styleTexts(frameDoc(s), s.selection, styleOf(patch), currentMeasure());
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
            min={SIZE.min}
            max={SIZE.max}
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
          <OptionChoice
            label="Alignement"
            value={o.align}
            choices={ALIGNS}
            compact
            onChange={align => change({ align })}
          />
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
  defaults: { font: 'caveat', size: 64, bold: false, italic: false, align: 'left' },
  engine: { kind: 'text' },
  pointer: textSession,
  Options: TextOptionsBar,
  help: {
    body: (
      <>
        <p>
          Un clic pose un texte et l’écrit sur place, à la couleur secondaire. Entrée va à la ligne ; Échap ou un clic à
          côté le termine, un texte vide disparaît. Un clic sur un texte le réécrit, comme un double-clic avec la
          Sélection.
        </p>
        <p>
          La police, la taille, le gras, l’italique et l’alignement valent pour les textes suivants et pour le texte
          choisi. Les seize polices, les manuscrites en tête, sont libres ; leurs licences :{' '}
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
