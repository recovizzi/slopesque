// A room's emoji in the editor: its picture (RichText, as the chat shows it); a name the room no longer has stays its
// text.
import { NodeViewWrapper, type ReactNodeViewProps } from '@tiptap/react';
import { RichText } from '../../../design';
import { useCustomEmoji } from '../useDocContext';

export function EmojiView({ node }: ReactNodeViewProps) {
  const custom = useCustomEmoji();
  return (
    <NodeViewWrapper as="span" className="rt-emoji">
      <RichText text={`:${String(node.attrs.name)}:`} custom={custom} links={false} />
    </NodeViewWrapper>
  );
}
