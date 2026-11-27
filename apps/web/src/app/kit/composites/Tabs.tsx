// ?kit: Tabs — text, with something after them (a close button), with icons (the left drawer's).
import { useState } from 'react';
import { IconButton, Tabs } from '../../../design';

export const title = 'Tabs';
export const order = 30;

export default function TabsDemo() {
  const [tab, setTab] = useState<'profile' | 'extension' | 'game'>('profile');
  const [left, setLeft] = useState<'chat' | 'ranking' | 'palmares'>('chat');
  return (
    <>
      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'profile', label: 'Profil' },
          { id: 'extension', label: 'Extension' },
          { id: 'game', label: 'Partie' },
        ]}
      >
        <IconButton icon="close" label="Fermer" />
      </Tabs>
      <Tabs
        value={left}
        onChange={setLeft}
        tabs={[
          { id: 'chat', label: 'Chat', icon: 'chat' },
          { id: 'ranking', label: 'Classement', icon: 'trophy' },
          { id: 'palmares', label: 'Palmarès', icon: 'chart' },
        ]}
      />
    </>
  );
}
