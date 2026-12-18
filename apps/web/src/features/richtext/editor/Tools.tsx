// The editor's tools (openspec: add-richtext-app, « Barre d'outils »; add-book-app, « Éditeur réutilisable par
// profil »): a vertical bar at the left of the page, each button's name and shortcut in the library's tooltip, the
// marks at the caret pressed (`aria-pressed`). The style (Texte, Titre 1, Titre 2), « Police » (when the profile offers
// it: FontTools.tsx), in a book its size and line spacing, the alignment (its icon the caret's: its line's, or its
// cells' in a table; tool-menus.tsx) and, in a box whose host lets it be chosen, the vertical one beside it, the marks,
// in a book the colour and the highlight (ColourTool.tsx: their icons show the caret's), the lists and the blocks
// behind a button that opens its menu to the right; « Tableau » (TablePick); « Insérer » (InsertMenu.tsx): an image, a
// GIF, a sticker, an emoji, a mention — each one when the profile has it. A short panel (under 420 px high) puts the
// blocks, a book's size and spacing (two settings: each its row with its value, opening its panel as a submenu) and the
// history behind « ⋯ », whose menu scrolls to its end at any height; lower still, the bar goes on in a second column
// (Toolbar `wrap`): every tool in reach. A profile without the history (a book's: its host's buttons drive it) shows
// Annuler / Rétablir nowhere. Last, the theme button of a host that lets the person choose the glass's tone.
import { useEditorState, type Editor } from '@tiptap/react';
import { useRef } from 'react';
import {
  FileInput,
  GlassToneButton,
  IconButton,
  Toolbar,
  type GlassToneButtonProps,
  type IconName,
} from '../../../design';
import { RICH_DOC_LIMITS, TOO_MANY_TABLES } from '@slopesque/shared';
import { alignAt } from './align';
import { ColourTool } from './ColourTool';
import { FontMenu, LeadingMenu, SizeMenu, StyleSubs, type StyleBase } from './FontTools';
import { HistoryButtons, HistoryItems } from './HistoryTools';
import { InsertMenu } from './InsertMenu';
import { addImages } from './media';
import { useWriting } from './parts';
import { tableCount } from './table-ops';
import { TablePick } from './TablePick';
import { AlignMenu, blockItems, ListsMenu, ParagraphMenu, PlaceMenu, ToolMenu, type PlaceChoice } from './tool-menus';

/** What a host adds to a book's bar (DocBox): the text's size and spacing by default (its look: the book's styles
 *  are offered with it), the book's own fonts, its palette and its text's own colour, the text's place in its box. */
export interface ToolsExtras {
  base?: StyleBase;
  bookFonts?: readonly string[];
  palette?: readonly string[];
  ink?: string;
  place?: PlaceChoice;
}

interface Props {
  editor: Editor;
  short: boolean;
  onLink: () => void;
  extras?: ToolsExtras;
  /** `glass`: in a host's glass interface (DocBox's `tone`, DocEditor's `glass`). */
  tone?: 'plain' | 'glass';
  /** The theme button at the bar's end (DocEditor's `glass` and `onGlassChange`); absent: none. */
  theme?: Pick<GlassToneButtonProps, 'value' | 'onChange'>;
}

export function Tools({ editor, short, onLink, extras = {}, tone = 'plain', theme }: Props) {
  const { parts } = useWriting();
  const styles = parts.styles;
  const base = styles ? extras.base : undefined;
  const s = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      h1: e.isActive('heading', { level: 1 }),
      h2: e.isActive('heading', { level: 2 }),
      bold: e.isActive('bold'),
      italic: e.isActive('italic'),
      underline: e.isActive('underline'),
      strike: e.isActive('strike'),
      code: e.isActive('code'),
      link: e.isActive('link'),
      bullet: e.isActive('bulletList'),
      ordered: e.isActive('orderedList'),
      tasks: e.isActive('taskList'),
      quote: e.isActive('blockquote'),
      pre: e.isActive('codeBlock'),
      align: alignAt(e.state).align,
      inTable: e.isActive('table'),
      tables: tableCount(e.state.doc),
      undo: e.can().undo(),
      redo: e.can().redo(),
    }),
  });
  const file = useRef<HTMLInputElement>(null);
  const run = () => editor.chain().focus();
  const mark = (icon: IconName, label: string, on: boolean, act: () => void) => (
    <IconButton icon={icon} label={label} size="sm" tip pressed={on} onClick={act} />
  );
  return (
    <Toolbar label="Mise en forme" orientation="vertical" wrap tone={tone} className="rt-tools">
      <ParagraphMenu editor={editor} h1={s.h1} h2={s.h2} />
      {parts.fonts && <FontMenu editor={editor} bookFonts={extras.bookFonts} />}
      {base && !short && <SizeMenu editor={editor} base={base} />}
      {base && !short && <LeadingMenu editor={editor} base={base} />}
      <AlignMenu editor={editor} align={s.align} justify={styles} />
      {extras.place && <PlaceMenu place={extras.place} />}
      {mark('bold', 'Gras · Ctrl+B', s.bold, () => run().toggleBold().run())}
      {mark('italic', 'Italique · Ctrl+I', s.italic, () => run().toggleItalic().run())}
      {mark('underline', 'Souligné · Ctrl+U', s.underline, () => run().toggleUnderline().run())}
      {mark('strike', 'Barré · Ctrl+Maj+S', s.strike, () => run().toggleStrike().run())}
      {parts.code && mark('code', 'Code · Ctrl+E', s.code, () => run().toggleCode().run())}
      {parts.links && mark('link', 'Lien · Ctrl+K', s.link, onLink)}
      {styles && <ColourTool editor={editor} kind="color" palette={extras.palette ?? []} ink={extras.ink} />}
      {styles && <ColourTool editor={editor} kind="highlight" palette={extras.palette ?? []} />}
      <ListsMenu editor={editor} s={s} tasks={parts.tasks} />
      {!short && (
        <ToolMenu icon="quote" label="Blocs">
          {close => blockItems(editor, s, parts.code, close)}
        </ToolMenu>
      )}
      {parts.tables && (
        <TablePick
          reason={
            s.inTable ? 'Pas de tableau dans un tableau.' : s.tables >= RICH_DOC_LIMITS.tables ? TOO_MANY_TABLES : null
          }
          onCreate={(cols, rows, header) => run().insertTable({ cols, rows, withHeaderRow: header }).run()}
        />
      )}
      <InsertMenu editor={editor} onImage={() => file.current?.click()} />
      {short ? (
        <ToolMenu icon="more" label="Plus d’outils">
          {close => (
            <>
              {blockItems(editor, s, parts.code, close)}
              {base && <StyleSubs editor={editor} base={base} close={close} />}
              {parts.history && <HistoryItems editor={editor} undo={s.undo} redo={s.redo} close={close} />}
            </>
          )}
        </ToolMenu>
      ) : (
        parts.history && <HistoryButtons editor={editor} undo={s.undo} redo={s.redo} />
      )}
      {theme && <GlassToneButton {...theme} size="sm" />}
      <FileInput ref={file} accept="image/*" multiple onFiles={f => void addImages(editor, f)} />
    </Toolbar>
  );
}
