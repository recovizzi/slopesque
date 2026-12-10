// The chat's lines alone in the component tests: the MessageList in its ChatComposerProvider (as Chat mounts it);
// `seen` hears the composer after each change (the reply or the edit a line asked).
import { useEffect, type ReactNode } from 'react';
import type { CustomEmoji } from '../../../lib/emoji';
import { ChatComposerProvider, useChatComposer, type ChatComposer } from '../composer/context';
import { MessageList } from './MessageList';

interface Props {
  custom?: CustomEmoji[];
  seen?: (composer: ChatComposer) => void;
  children?: ReactNode;
}

export const ListAlone = ({ custom = [], seen, children }: Props) => (
  <ChatComposerProvider>
    <Lines custom={custom} seen={seen} />
    {children}
  </ChatComposerProvider>
);

function Lines({ custom, seen }: Pick<Props, 'custom' | 'seen'>) {
  const composer = useChatComposer();
  useEffect(() => seen?.(composer), [composer, seen]);
  return <MessageList custom={custom ?? []} />;
}
