// ?kit: Drawer — the left one (its tabs) and the right one (a close button, a DrawerBody), around a stage.
import { useState } from 'react';
import { Drawer, DrawerBody, DrawerHeading, Field, Tabs, TextInput } from '../../../design';

export const title = 'Drawer';
export const order = 100;

export default function DrawerDemo() {
  const [tab, setTab] = useState<'chat' | 'ranking'>('chat');
  return (
    <div className="kit-shell">
      <div className="main">
        <Drawer side="left" open>
          <Tabs
            variant="icons"
            value={tab}
            onChange={setTab}
            tabs={[
              { id: 'chat', label: 'Chat', icon: 'chat' },
              { id: 'ranking', label: 'Joueurs', icon: 'users' },
            ]}
          />
        </Drawer>
        <main className="stage">la scène</main>
        <Drawer side="right" open onClose={() => undefined}>
          <DrawerBody>
            <Field label="Pseudo">
              <TextInput defaultValue="Léa" />
            </Field>
            <DrawerHeading>Réglages du jeu</DrawerHeading>
          </DrawerBody>
        </Drawer>
      </div>
    </div>
  );
}
