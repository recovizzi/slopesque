// ?kit: Tabs — text, with something after them (a close button), with icons, icons only for the tabs not chosen (the
// left drawer's), pills (the GIF window's).
import { useState } from 'react';
import { IconButton, Tabs } from '../../../design';

export const title = 'Tabs';
export const order = 30;

export default function TabsDemo() {
  const [tab, setTab] = useState<'profile' | 'extension' | 'game'>('profile');
  const [left, setLeft] = useState<'chat' | 'ranking' | 'palmares'>('chat');
  const [gif, setGif] = useState<'trending' | 'recent' | 'favorites'>('trending');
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
      <Tabs
        variant="icons"
        value={left}
        onChange={setLeft}
        tabs={[
          { id: 'chat', label: 'Chat', icon: 'chat', title: 'Chat' },
          { id: 'ranking', label: 'Classement', icon: 'trophy', title: 'Classement' },
          { id: 'palmares', label: 'Palmarès', icon: 'chart', title: 'Palmarès' },
        ]}
      />
      <Tabs
        variant="pills"
        value={gif}
        onChange={setGif}
        tabs={[
          { id: 'trending', label: 'Tendances' },
          { id: 'recent', label: 'Récents' },
          { id: 'favorites', label: 'Favoris' },
        ]}
      />
    </>
  );
}
