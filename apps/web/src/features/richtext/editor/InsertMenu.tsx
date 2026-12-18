// The bar's « Insérer » (Tools.tsx): an image (the bar's file input, `onImage`), a GIF, a sticker, an emoji — the
// picker opened next to the menu's button (picks.tsx) —, a mention; each one when the profile has it.
import type { Editor } from '@tiptap/react';
import { useRef } from 'react';
import { MenuItem } from '../../../design';
import { startMention } from './media';
import { useWriting } from './parts';
import { usePicks } from './picks';
import { ToolMenu } from './tool-menus';

export function InsertMenu({ editor, onImage }: { editor: Editor; onImage: () => void }) {
  const { parts } = useWriting();
  const picks = usePicks();
  const insert = useRef<HTMLSpanElement>(null);
  return (
    <span ref={insert} className="rt-tools-insert">
      <ToolMenu icon="plus" label="Insérer">
        {close => {
          const pick = (kind: 'gif' | 'sticker' | 'emoji') => () => {
            close();
            if (insert.current) picks.ask(kind, insert.current);
          };
          return (
            <>
              <MenuItem icon="image" onClick={() => (close(), onImage())}>
                Image
              </MenuItem>
              {parts.gifs && (
                <MenuItem icon="gif" onClick={pick('gif')}>
                  GIF
                </MenuItem>
              )}
              {parts.stickers && (
                <MenuItem icon="sticker" onClick={pick('sticker')}>
                  Sticker
                </MenuItem>
              )}
              {parts.emoji && (
                <MenuItem icon="smile" keys=":" onClick={pick('emoji')}>
                  Emoji
                </MenuItem>
              )}
              {parts.mentions && (
                <MenuItem icon="at" keys="@" onClick={() => (close(), startMention(editor))}>
                  Mentionner
                </MenuItem>
              )}
            </>
          );
        }}
      </ToolMenu>
    </span>
  );
}
