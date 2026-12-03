// The editor's tools (openspec: add-richtext-app, « Barre d'outils », the user's choice B): a vertical bar at the
// left of the page, each button's name and shortcut in the library's tooltip, the marks at the caret pressed
// (`aria-pressed`). The style (Texte, Titre 1, Titre 2), the alignment (its icon the caret's: its line's, or its
// cells' in a table), the lists and the blocks behind a button that opens its menu
// to the right; « Tableau » (TablePick); « Insérer »: an image, a GIF, a sticker, an emoji, a mention. A short panel (under 420 px high) puts
// the blocks and the history behind « ⋯ ».
import { useEditorState, type Editor } from '@tiptap/react';
import { useRef, useState, type ReactNode } from 'react';
import { FileInput, IconButton, Menu, MenuItem, Popover, Toolbar, type IconName } from '../../../design';
import { RICH_DOC_LIMITS, TOO_MANY_TABLES, type DocAlign } from '@slopesque/shared';
import { ALIGN_KEYS, alignAt, setAlign } from './align';
import { addImages, startMention } from './media';
import { tableCount } from './table';
import { TablePick } from './TablePick';
import { askPick } from './picks';

const ALIGN_ICONS: Record<DocAlign, IconName> = { left: 'alignLeft', center: 'alignCenter', right: 'alignRight' };
const ALIGNS: [DocAlign, string][] = [
  ['left', 'Aligner à gauche'],
  ['center', 'Centrer'],
  ['right', 'Aligner à droite'],
];

interface Props {
  editor: Editor;
  short: boolean;
  onLink: () => void;
}

function ToolMenu({
  icon,
  label,
  children,
}: {
  icon: IconName;
  label: string;
  children: (close: () => void) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Popover
      open={open}
      onClose={() => setOpen(false)}
      trigger={
        <IconButton
          icon={icon}
          label={label}
          size="sm"
          tip
          aria-haspopup="menu"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        />
      }
    >
      <Menu side="right" label={label}>
        {children(() => setOpen(false))}
      </Menu>
    </Popover>
  );
}

export function Tools({ editor, short, onLink }: Props) {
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
  const file = useRef<HTMLInputElement>(null),
    insert = useRef<HTMLSpanElement>(null);
  const run = () => editor.chain().focus();
  const mark = (icon: IconName, label: string, on: boolean, act: () => void) => (
    <IconButton icon={icon} label={label} size="sm" tip pressed={on} onClick={act} />
  );
  const blocks = (close: () => void) => (
    <>
      <MenuItem icon="quote" keys="> " checked={s.quote} onClick={() => (close(), run().toggleBlockquote().run())}>
        Citation
      </MenuItem>
      <MenuItem icon="codeBlock" keys="```" checked={s.pre} onClick={() => (close(), run().toggleCodeBlock().run())}>
        Bloc de code
      </MenuItem>
      <MenuItem icon="separator" keys="---" onClick={() => (close(), run().setHorizontalRule().run())}>
        Séparateur
      </MenuItem>
    </>
  );
  const history = (
    <>
      <IconButton
        icon="undo"
        label="Annuler · Ctrl+Z"
        size="sm"
        tip
        disabled={!s.undo}
        onClick={() => run().undo().run()}
      />
      <IconButton
        icon="redo"
        label="Rétablir · Ctrl+Maj+Z"
        size="sm"
        tip
        disabled={!s.redo}
        onClick={() => run().redo().run()}
      />
    </>
  );
  return (
    <Toolbar label="Mise en forme" orientation="vertical" className="rt-tools">
      <ToolMenu icon="heading" label="Style du paragraphe">
        {close => (
          <>
            <MenuItem
              icon="richText"
              keys="Ctrl+Alt+0"
              checked={!s.h1 && !s.h2}
              onClick={() => (close(), run().setParagraph().run())}
            >
              Texte
            </MenuItem>
            <MenuItem
              icon="heading"
              keys="# "
              checked={s.h1}
              onClick={() => (close(), run().setHeading({ level: 1 }).run())}
            >
              Titre 1
            </MenuItem>
            <MenuItem
              icon="heading"
              keys="## "
              checked={s.h2}
              onClick={() => (close(), run().setHeading({ level: 2 }).run())}
            >
              Titre 2
            </MenuItem>
          </>
        )}
      </ToolMenu>
      <ToolMenu icon={ALIGN_ICONS[s.align]} label="Alignement">
        {close =>
          ALIGNS.map(([a, label]) => (
            <MenuItem
              key={a}
              icon={ALIGN_ICONS[a]}
              keys={ALIGN_KEYS[a]}
              checked={s.align === a}
              onClick={() => (close(), setAlign(editor, a))}
            >
              {label}
            </MenuItem>
          ))
        }
      </ToolMenu>
      {mark('bold', 'Gras · Ctrl+B', s.bold, () => run().toggleBold().run())}
      {mark('italic', 'Italique · Ctrl+I', s.italic, () => run().toggleItalic().run())}
      {mark('underline', 'Souligné · Ctrl+U', s.underline, () => run().toggleUnderline().run())}
      {mark('strike', 'Barré · Ctrl+Maj+S', s.strike, () => run().toggleStrike().run())}
      {mark('code', 'Code · Ctrl+E', s.code, () => run().toggleCode().run())}
      {mark('link', 'Lien · Ctrl+K', s.link, onLink)}
      <ToolMenu icon="listBullet" label="Listes">
        {close => (
          <>
            <MenuItem
              icon="listBullet"
              keys="- "
              checked={s.bullet}
              onClick={() => (close(), run().toggleBulletList().run())}
            >
              Liste à puces
            </MenuItem>
            <MenuItem
              icon="listOrdered"
              keys="1. "
              checked={s.ordered}
              onClick={() => (close(), run().toggleOrderedList().run())}
            >
              Liste numérotée
            </MenuItem>
            <MenuItem
              icon="checklist"
              keys="[] "
              checked={s.tasks}
              onClick={() => (close(), run().toggleTaskList().run())}
            >
              Cases à cocher
            </MenuItem>
          </>
        )}
      </ToolMenu>
      {!short && (
        <ToolMenu icon="quote" label="Blocs">
          {blocks}
        </ToolMenu>
      )}
      <TablePick
        reason={
          s.inTable ? 'Pas de tableau dans un tableau.' : s.tables >= RICH_DOC_LIMITS.tables ? TOO_MANY_TABLES : null
        }
        onCreate={(cols, rows, header) => run().insertTable({ cols, rows, withHeaderRow: header }).run()}
      />
      <span ref={insert} className="rt-tools-insert">
        <ToolMenu icon="plus" label="Insérer">
          {close => {
            const pick = (kind: 'gif' | 'sticker' | 'emoji') => () => {
              close();
              if (insert.current) askPick(kind, insert.current);
            };
            return (
              <>
                <MenuItem icon="image" onClick={() => (close(), file.current?.click())}>
                  Image
                </MenuItem>
                <MenuItem icon="gif" onClick={pick('gif')}>
                  GIF
                </MenuItem>
                <MenuItem icon="sticker" onClick={pick('sticker')}>
                  Sticker
                </MenuItem>
                <MenuItem icon="smile" keys=":" onClick={pick('emoji')}>
                  Emoji
                </MenuItem>
                <MenuItem icon="at" keys="@" onClick={() => (close(), startMention(editor))}>
                  Mentionner
                </MenuItem>
              </>
            );
          }}
        </ToolMenu>
      </span>
      {short ? (
        <ToolMenu icon="more" label="Plus d’outils">
          {close => (
            <>
              {blocks(close)}
              <MenuItem icon="undo" keys="Ctrl+Z" disabled={!s.undo} onClick={() => (close(), run().undo().run())}>
                Annuler
              </MenuItem>
              <MenuItem icon="redo" keys="Ctrl+Maj+Z" disabled={!s.redo} onClick={() => (close(), run().redo().run())}>
                Rétablir
              </MenuItem>
            </>
          )}
        </ToolMenu>
      ) : (
        history
      )}
      <FileInput ref={file} accept="image/*" multiple onFiles={f => void addImages(editor, f)} />
    </Toolbar>
  );
}
