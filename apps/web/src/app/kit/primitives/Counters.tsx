// ?kit: Counter (nothing at 0, « 9+ » above 9, red or blue), on an IconButton and on a Tab.
import { useState } from 'react';
import { Counter, IconButton, Tabs } from '../../../design';

export const title = 'Counter';
export const order = 25;

export default function Counters() {
  const [tab, setTab] = useState<'chat' | 'requests'>('chat');
  return (
    <>
      <div className="kit-row">
        <Counter count={0} label="0 message" />
        <Counter count={1} label="1 nouveau message" />
        <Counter count={9} label="9 nouveaux messages" />
        <Counter count={12} label="12 nouveaux messages" />
        <Counter count={3} tone="accent" label="3 demandes" />
      </div>
      <div className="kit-row">
        <IconButton icon="chat" label="Chat" />
        <IconButton icon="chat" label="Chat" count={2} countLabel="2 nouveaux messages" />
        <IconButton icon="chat" label="Chat" count={15} countLabel="15 nouveaux messages" />
        <IconButton icon="chat" label="Chat" count={4} countTone="accent" countLabel="4 demandes" size="sm" />
      </div>
      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'chat', label: 'Chat', count: 3, countLabel: '3 nouveaux messages' },
          { id: 'requests', label: 'Demandes', count: 11, countTone: 'accent', countLabel: '11 demandes' },
        ]}
      />
    </>
  );
}
