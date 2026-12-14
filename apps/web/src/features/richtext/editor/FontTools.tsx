// The bar's text menus (openspec: add-book-app, T-161b, F-072): « Police » — the document's own font first
// (« Par défaut »), then the bundled fonts, each name in its own font (all loaded when it opens, never before), then a
// book's own fonts —; in a book, « Taille du texte » (points, the document's first) and « Interligne ». In a short
// panel the two last fold into « Plus d'outils » as its sections (sizeItems, leadingItems).
import { useEditorState, type Editor } from '@tiptap/react';
import type { FontRef } from '@slopesque/shared';
import { IconButton, MenuButton, MenuItem, MenuSection, ScrollArea } from '../../../design';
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

function useLineStyle(editor: Editor) {
  return useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      size: runStyle(e).size,
      leading: (e.state.selection.$from.parent.attrs.leading as number | null | undefined) ?? null,
    }),
  });
}

/** The sizes' items. */
export function SizeItems({ editor, close }: { editor: Editor; close: () => void }) {
  const { size } = useLineStyle(editor);
  return (
    <>
      <MenuItem checked={size === null} onClick={() => (close(), setRun(editor, 'size', null))}>
        {DEFAULT}
      </MenuItem>
      {SIZES.map(n => (
        <MenuItem key={n} checked={size === n} onClick={() => (close(), setRun(editor, 'size', n))}>
          {`${n} pt`}
        </MenuItem>
      ))}
    </>
  );
}

/** The line spacings' items. */
export function LeadingItems({ editor, close }: { editor: Editor; close: () => void }) {
  const { leading } = useLineStyle(editor);
  return (
    <>
      <MenuItem checked={leading === null} onClick={() => (close(), setLeading(editor, null))}>
        {DEFAULT}
      </MenuItem>
      {LEADINGS.map(n => (
        <MenuItem key={n} checked={leading === n} onClick={() => (close(), setLeading(editor, n))}>
          {fmt(n)}
        </MenuItem>
      ))}
    </>
  );
}

export const SizeMenu = ({ editor }: { editor: Editor }) => (
  <ToolMenu icon="textTool" label="Taille du texte">
    {close => (
      <ScrollArea className="rt-font-list">
        <SizeItems editor={editor} close={close} />
      </ScrollArea>
    )}
  </ToolMenu>
);

export const LeadingMenu = ({ editor }: { editor: Editor }) => (
  <ToolMenu icon="lineHeight" label="Interligne">
    {close => <LeadingItems editor={editor} close={close} />}
  </ToolMenu>
);

/** In « Plus d'outils »: the sizes and the spacings, as sections. */
export const StyleSections = ({ editor, close }: { editor: Editor; close: () => void }) => (
  <>
    <MenuSection title="Taille du texte">
      <ScrollArea className="rt-font-list">
        <SizeItems editor={editor} close={close} />
      </ScrollArea>
    </MenuSection>
    <MenuSection title="Interligne">
      <LeadingItems editor={editor} close={close} />
    </MenuSection>
  </>
);
