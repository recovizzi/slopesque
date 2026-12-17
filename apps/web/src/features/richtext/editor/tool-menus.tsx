// The bar's menus (Tools.tsx): a button that opens its menu to the right (ToolMenu); the paragraph's style (Texte,
// Titre 1, Titre 2); the alignment — its icon the caret's, justified in a book —, and beside it, the same kind of
// button, the vertical alignment — the text's place in its box when the host lets it be chosen (DocBox: top, middle,
// bottom), its icon the place's —; the lists (checklists when the profile has them); the blocks (quote, code block
// when it has code, separator).
import type { Editor } from '@tiptap/react';
import type { ReactNode } from 'react';
import { IconButton, MenuButton, MenuItem, type IconName } from '../../../design';
import { ALIGNS } from '../model';
import type { BoxAlign } from '../view/book-look';
import { ALIGN_KEYS, setAlign } from './align';
import type { BookAlign } from '@slopesque/shared';

export function ToolMenu({
  icon,
  label,
  children,
}: {
  icon: IconName;
  label: string;
  children: (close: () => void) => ReactNode;
}) {
  return (
    <MenuButton
      label={label}
      side="right"
      trigger={(open, toggle) => (
        <IconButton
          icon={icon}
          label={label}
          size="sm"
          tip
          aria-haspopup="menu"
          aria-expanded={open}
          onClick={toggle}
        />
      )}
    >
      {children}
    </MenuButton>
  );
}

const run = (editor: Editor) => editor.chain().focus();

export function ParagraphMenu({ editor, h1, h2 }: { editor: Editor; h1: boolean; h2: boolean }) {
  return (
    <ToolMenu icon="heading" label="Style du paragraphe">
      {close => (
        <>
          <MenuItem
            icon="richText"
            keys="Ctrl+Alt+0"
            checked={!h1 && !h2}
            onClick={() => (close(), run(editor).setParagraph().run())}
          >
            Texte
          </MenuItem>
          <MenuItem
            icon="heading"
            keys="# "
            checked={h1}
            onClick={() => (close(), run(editor).setHeading({ level: 1 }).run())}
          >
            Titre 1
          </MenuItem>
          <MenuItem
            icon="heading"
            keys="## "
            checked={h2}
            onClick={() => (close(), run(editor).setHeading({ level: 2 }).run())}
          >
            Titre 2
          </MenuItem>
        </>
      )}
    </ToolMenu>
  );
}

const JUSTIFY = { value: 'justify', icon: 'alignJustify', label: 'Justifier' } as const;
const PLACES: { value: BoxAlign; icon: IconName; label: string }[] = [
  { value: 'top', icon: 'valignTop', label: 'En haut' },
  { value: 'center', icon: 'valignMiddle', label: 'Au centre' },
  { value: 'bottom', icon: 'valignBottom', label: 'En bas' },
];

/** The text's place in its box, chosen by its host (DocBox's `valign`). */
export interface PlaceChoice {
  value: BoxAlign;
  onChange: (v: BoxAlign) => void;
}

export function AlignMenu({ editor, align, justify }: { editor: Editor; align: BookAlign; justify: boolean }) {
  const aligns = justify ? [...ALIGNS, JUSTIFY] : ALIGNS;
  return (
    <ToolMenu icon={aligns.find(o => o.value === align)?.icon ?? 'alignLeft'} label="Alignement">
      {close =>
        aligns.map(o => (
          <MenuItem
            key={o.value}
            icon={o.icon}
            keys={ALIGN_KEYS[o.value]}
            checked={align === o.value}
            onClick={() => (close(), setAlign(editor, o.value))}
          >
            {o.label}
          </MenuItem>
        ))
      }
    </ToolMenu>
  );
}

/** « Alignement vertical »: the text's place in its box, beside « Alignement », the same kind of button. */
export function PlaceMenu({ place }: { place: PlaceChoice }) {
  return (
    <ToolMenu icon={PLACES.find(o => o.value === place.value)?.icon ?? 'valignTop'} label="Alignement vertical">
      {close =>
        PLACES.map(o => (
          <MenuItem
            key={o.value}
            icon={o.icon}
            checked={place.value === o.value}
            onClick={() => (close(), place.onChange(o.value))}
          >
            {o.label}
          </MenuItem>
        ))
      }
    </ToolMenu>
  );
}

export function ListsMenu({
  editor,
  s,
  tasks,
}: {
  editor: Editor;
  s: { bullet: boolean; ordered: boolean; tasks: boolean };
  tasks: boolean;
}) {
  return (
    <ToolMenu icon="listBullet" label="Listes">
      {close => (
        <>
          <MenuItem
            icon="listBullet"
            keys="- "
            checked={s.bullet}
            onClick={() => (close(), run(editor).toggleBulletList().run())}
          >
            Liste à puces
          </MenuItem>
          <MenuItem
            icon="listOrdered"
            keys="1. "
            checked={s.ordered}
            onClick={() => (close(), run(editor).toggleOrderedList().run())}
          >
            Liste numérotée
          </MenuItem>
          {tasks && (
            <MenuItem
              icon="checklist"
              keys="[] "
              checked={s.tasks}
              onClick={() => (close(), run(editor).toggleTaskList().run())}
            >
              Cases à cocher
            </MenuItem>
          )}
        </>
      )}
    </ToolMenu>
  );
}

/** The blocks' items (« Blocs », or « Plus d'outils » in a short panel). */
export function blockItems(editor: Editor, s: { quote: boolean; pre: boolean }, code: boolean, close: () => void) {
  return (
    <>
      <MenuItem
        icon="quote"
        keys="> "
        checked={s.quote}
        onClick={() => (close(), run(editor).toggleBlockquote().run())}
      >
        Citation
      </MenuItem>
      {code && (
        <MenuItem
          icon="codeBlock"
          keys="```"
          checked={s.pre}
          onClick={() => (close(), run(editor).toggleCodeBlock().run())}
        >
          Bloc de code
        </MenuItem>
      )}
      <MenuItem icon="separator" keys="---" onClick={() => (close(), run(editor).setHorizontalRule().run())}>
        Séparateur
      </MenuItem>
    </>
  );
}
