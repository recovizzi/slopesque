// Annuler / Rétablir in the bar (Tools.tsx): two buttons, or, in a short panel, two items of « ⋯ ». Each one greyed
// while the editor's history has nothing that way.
import type { Editor } from '@tiptap/react';
import { IconButton, MenuItem } from '../../../design';

interface Props {
  editor: Editor;
  undo: boolean;
  redo: boolean;
}

export function HistoryButtons({ editor, undo, redo }: Props) {
  return (
    <>
      <IconButton
        icon="undo"
        label="Annuler · Ctrl+Z"
        size="sm"
        tip
        disabled={!undo}
        onClick={() => editor.chain().focus().undo().run()}
      />
      <IconButton
        icon="redo"
        label="Rétablir · Ctrl+Maj+Z"
        size="sm"
        tip
        disabled={!redo}
        onClick={() => editor.chain().focus().redo().run()}
      />
    </>
  );
}

export function HistoryItems({ editor, undo, redo, close }: Props & { close: () => void }) {
  return (
    <>
      <MenuItem
        icon="undo"
        keys="Ctrl+Z"
        disabled={!undo}
        onClick={() => (close(), editor.chain().focus().undo().run())}
      >
        Annuler
      </MenuItem>
      <MenuItem
        icon="redo"
        keys="Ctrl+Maj+Z"
        disabled={!redo}
        onClick={() => (close(), editor.chain().focus().redo().run())}
      >
        Rétablir
      </MenuItem>
    </>
  );
}
