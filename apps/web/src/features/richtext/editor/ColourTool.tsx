// A book's colours in the bar (openspec: add-book-app, F-072): « Couleur du texte » and « Surligner », each a button
// that opens its window next to it — the document's own colour (« Par défaut ») or no highlight (« Aucun »), the book's
// palette (its host's), and any colour (the library's ColorPicker). The window opens through the Floating's portal,
// out of the page's zoom (a box mounted in a scaled page, design.md § 15).
import { useEditorState, type Editor } from '@tiptap/react';
import { useState } from 'react';
import { Button, ColorPicker, cssVars, Floating, IconButton, Pressable } from '../../../design';
import { runStyle, setHighlight, setRun } from './styles';

type Kind = 'color' | 'highlight';
const WORDS: Record<Kind, { label: string; none: string; icon: 'colours' | 'highlight' }> = {
  color: { label: 'Couleur du texte', none: 'Par défaut', icon: 'colours' },
  highlight: { label: 'Surligner', none: 'Aucun', icon: 'highlight' },
};

/** A colour as the document keeps it: `#rrggbb` when opaque. */
const kept = (c: string) => (c.length === 9 && c.endsWith('ff') ? c.slice(0, 7) : c).toLowerCase();

export function ColourTool({ editor, kind, palette }: { editor: Editor; kind: Kind; palette: readonly string[] }) {
  const now = useEditorState({
    editor,
    selector: ({ editor: e }) =>
      kind === 'color' ? runStyle(e).color : ((e.getAttributes('highlight').color as string | undefined) ?? null),
  });
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const close = () => setAnchor(null);
  const w = WORDS[kind];
  // the picker's moves keep the focus in it (no `focus`): the selection stays the editor's
  const set = (c: string | null, focus = true) =>
    kind === 'color' ? setRun(editor, 'color', c, focus) : setHighlight(editor, c, focus);
  return (
    <>
      <IconButton
        icon={w.icon}
        label={w.label}
        size="sm"
        tip
        pressed={now !== null}
        aria-expanded={anchor !== null}
        onClick={e => setAnchor(anchor ? null : e.currentTarget)}
      />
      {anchor && (
        <Floating
          anchor={anchor}
          onClose={close}
          portal
          fit
          hug
          maxW={260}
          className="rt-colour"
          role="dialog"
          aria-label={w.label}
        >
          <div className="rt-colour-head">
            <Button size="xs" variant="ghost" pressed={now === null} onClick={() => (set(null), close())}>
              {w.none}
            </Button>
            {palette.map(c => (
              <Pressable
                key={c}
                className="rt-swatch"
                style={cssVars({ 'rt-swatch': c })}
                aria-label={c}
                aria-pressed={now === c}
                onClick={() => (set(c), close())}
              />
            ))}
          </div>
          <ColorPicker label={w.label} value={now ?? palette[0] ?? ''} onChange={c => set(kept(c), false)} />
        </Floating>
      )}
    </>
  );
}
