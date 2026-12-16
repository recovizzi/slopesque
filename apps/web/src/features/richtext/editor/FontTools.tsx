// The bar's text menus (openspec: add-book-app, T-161b, F-072): « Police » — the document's own font first
// (« Par défaut »), then the bundled fonts, each name in its own font (all loaded when it opens, never before), then a
// book's own fonts —; in a book, « Taille du texte » (points) and « Interligne », each the same panel: the value now
// first, typed directly (a precise value within the book's bounds; Enter closes the menu), then the recommended values
// — the document's own first (« Par défaut ») — in a list that scrolls. In a short panel the two fold into
// « Plus d'outils » as two settings (StyleSubs), each row showing its value and opening its panel as a submenu.
import { useEditorState, type Editor } from '@tiptap/react';
import type { ReactNode } from 'react';
import { BOOK_DOC_LIMITS, type FontRef } from '@slopesque/shared';
import { IconButton, MenuButton, MenuItem, MenuSection, MenuSub, NumberStepper, ScrollArea } from '../../../design';
import { BUNDLED_FONTS, bundledFamily, familyOf, loadBundledFonts } from '../fonts';
import { runStyle, setLeading, setRun } from './styles';
import { ToolMenu } from './tool-menus';

/** The sizes offered, in points. */
export const SIZES = [8, 10, 12, 14, 16, 18, 20, 24, 28, 32, 40, 48, 64, 80] as const;
/** The line spacings offered (a factor of the size). */
export const LEADINGS = [1, 1.15, 1.3, 1.5, 1.8, 2] as const;
const DEFAULT = 'Par défaut';

const same = (a: FontRef | null, b: FontRef | null) => JSON.stringify(a) === JSON.stringify(b);
const fmt = (n: number) => n.toLocaleString('fr-FR');

export function FontMenu({ editor, bookFonts = [] }: { editor: Editor; bookFonts?: readonly string[] }) {
  const font = useEditorState({ editor, selector: ({ editor: e }) => JSON.stringify(runStyle(e).font) });
  const now = JSON.parse(font) as FontRef | null;
  const pick = (close: () => void, f: FontRef | null) => () => (close(), setRun(editor, 'font', f));
  return (
    <MenuButton
      label="Police"
      side="right"
      trigger={(open, toggle) => (
        <IconButton
          icon="font"
          label="Police"
          size="sm"
          tip
          aria-haspopup="menu"
          aria-expanded={open}
          onClick={() => {
            if (!open) void loadBundledFonts();
            toggle();
          }}
        />
      )}
    >
      {close => (
        <ScrollArea className="rt-font-list">
          <MenuItem checked={now === null} onClick={pick(close, null)}>
            {DEFAULT}
          </MenuItem>
          {BUNDLED_FONTS.map(f => (
            <MenuItem
              key={f.key}
              checked={same(now, { kind: 'builtin', key: f.key })}
              onClick={pick(close, { kind: 'builtin', key: f.key })}
            >
              <span style={{ fontFamily: bundledFamily(f.key) }}>{f.label}</span>
            </MenuItem>
          ))}
          {bookFonts.length > 0 && (
            <MenuSection title="Polices du livre">
              {bookFonts.map(family => {
                const ref: FontRef = { kind: 'book', family };
                return (
                  <MenuItem key={family} checked={same(now, ref)} onClick={pick(close, ref)}>
                    <span style={{ fontFamily: familyOf(ref) }}>{family}</span>
                  </MenuItem>
                );
              })}
            </MenuSection>
          )}
        </ScrollArea>
      )}
    </MenuButton>
  );
}

/** What the text is set to by default (the host's look): a book's size in points and its line spacing. */
export interface StyleBase {
  size: number;
  leading: number;
}

function useLineStyle(editor: Editor) {
  return useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      size: runStyle(e).size,
      leading: (e.state.selection.$from.parent.attrs.leading as number | null | undefined) ?? null,
    }),
  });
}

interface PanelProps {
  editor: Editor;
  base: StyleBase;
  close: () => void;
}

/** A setting's panel: its value typed (its unit after it), then its recommended values in a list that scrolls. */
function StylePanel({
  label,
  unit,
  value,
  bounds,
  step,
  onType,
  close,
  editor,
  children,
}: {
  label: string;
  unit?: string;
  value: number;
  bounds: { min: number; max: number };
  step: number;
  onType: (n: number) => void;
  close: () => void;
  editor: Editor;
  children: ReactNode;
}) {
  return (
    <>
      <div className="rt-style-field">
        <NumberStepper
          aria-label={unit ? `${label}, en ${unit === 'pt' ? 'points' : unit}` : label}
          min={bounds.min}
          max={bounds.max}
          step={step}
          value={value}
          onChange={onType}
          onFocus={e => e.currentTarget.select()}
          onEnter={() => {
            close();
            editor.commands.focus();
          }}
        />
        {unit && <span className="rt-style-unit">{unit}</span>}
      </div>
      <ScrollArea className="rt-font-list">{children}</ScrollArea>
    </>
  );
}

/** « Taille du texte »: the size now (the run's, else the document's), then « Par défaut » and the sizes offered. */
export function SizePanel({ editor, base, close }: PanelProps) {
  const { size } = useLineStyle(editor);
  return (
    <StylePanel
      label="Taille du texte"
      unit="pt"
      value={size ?? base.size}
      bounds={BOOK_DOC_LIMITS.size}
      step={0.5}
      onType={n => setRun(editor, 'size', n, false)}
      close={close}
      editor={editor}
    >
      <MenuItem checked={size === null} onClick={() => (close(), setRun(editor, 'size', null))}>
        {DEFAULT}
      </MenuItem>
      {SIZES.map(n => (
        <MenuItem key={n} checked={size === n} onClick={() => (close(), setRun(editor, 'size', n))}>
          {`${n} pt`}
        </MenuItem>
      ))}
    </StylePanel>
  );
}

/** « Interligne »: the line spacing now (the line's, else the document's), then « Par défaut » and the ones offered. */
export function LeadingPanel({ editor, base, close }: PanelProps) {
  const { leading } = useLineStyle(editor);
  return (
    <StylePanel
      label="Interligne"
      value={leading ?? base.leading}
      bounds={BOOK_DOC_LIMITS.leading}
      step={0.05}
      onType={n => setLeading(editor, n, false)}
      close={close}
      editor={editor}
    >
      <MenuItem checked={leading === null} onClick={() => (close(), setLeading(editor, null))}>
        {DEFAULT}
      </MenuItem>
      {LEADINGS.map(n => (
        <MenuItem key={n} checked={leading === n} onClick={() => (close(), setLeading(editor, n))}>
          {fmt(n)}
        </MenuItem>
      ))}
    </StylePanel>
  );
}

export const SizeMenu = ({ editor, base }: { editor: Editor; base: StyleBase }) => (
  <ToolMenu icon="textTool" label="Taille du texte">
    {close => <SizePanel editor={editor} base={base} close={close} />}
  </ToolMenu>
);

export const LeadingMenu = ({ editor, base }: { editor: Editor; base: StyleBase }) => (
  <ToolMenu icon="lineHeight" label="Interligne">
    {close => <LeadingPanel editor={editor} base={base} close={close} />}
  </ToolMenu>
);

/** In « Plus d'outils »: the size and the spacing, each a setting whose row shows its value and opens its panel. */
export function StyleSubs({ editor, base, close }: PanelProps) {
  const { size, leading } = useLineStyle(editor);
  return (
    <>
      <MenuSub label="Taille du texte" icon="textTool" value={`${fmt(size ?? base.size)} pt`}>
        <SizePanel editor={editor} base={base} close={close} />
      </MenuSub>
      <MenuSub label="Interligne" icon="lineHeight" value={fmt(leading ?? base.leading)}>
        <LeadingPanel editor={editor} base={base} close={close} />
      </MenuSub>
    </>
  );
}
