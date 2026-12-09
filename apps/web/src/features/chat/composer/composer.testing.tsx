// The chat's field alone in the component tests: the Composer in its ChatComposerProvider (as Chat mounts it), without
// the list or the windows; `onWindow` hears each window a command opens.
import { useEffect } from 'react';
import { Composer } from './Composer';
import { ChatComposerProvider, useChatComposer, type ChatModal } from './context';
import { useAttachments } from './useAttachments';

type Props = { onWindow?: (window: NonNullable<ChatModal>) => void };

export const ComposerAlone = (p: Props) => (
  <ChatComposerProvider>
    <Field {...p} />
  </ChatComposerProvider>
);

function Field({ onWindow }: Props) {
  const { inputRef, window } = useChatComposer(),
    files = useAttachments(inputRef, []);
  useEffect(() => {
    if (window) onWindow?.(window);
  }, [window, onWindow]);
  return <Composer files={files} custom={[]} />;
}
