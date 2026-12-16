// ?kit: ContextMenu — a card with a right click, a long press (touch) or Shift+F10; sections, a danger item; a card
// whose long press of a finger is its own (`touchHold={false}`: it would be picked up to be moved).
import { useState } from 'react';
import { Button, ContextMenu, MenuItem, MenuSection, Note } from '../../../design';

export const title = 'ContextMenu';

export default function ContextMenus() {
  const [done, setDone] = useState('');
  return (
    <div className="kit-row">
      <ContextMenu
        label="Actions de la page 3"
        items={close => {
          const act = (what: string) => () => (setDone(what), close());
          return (
            <>
              <MenuSection title="Page">
                <MenuItem icon="copy" keys="Ctrl+D" onClick={act('Dupliquée')}>
                  Dupliquer
                </MenuItem>
                <MenuItem icon="pencil" onClick={act('Renommée')}>
                  Renommer
                </MenuItem>
              </MenuSection>
              <MenuSection title="Danger">
                <MenuItem icon="trash" danger onClick={act('Supprimée')}>
                  Supprimer
                </MenuItem>
              </MenuSection>
            </>
          );
        }}
      >
        <Button variant="ghost">Page 3 : clic droit, appui long ou Maj+F10</Button>
      </ContextMenu>
      <ContextMenu
        label="Actions de la page 4"
        touchHold={false}
        items={close => (
          <MenuItem icon="copy" onClick={() => (setDone('Dupliquée'), close())}>
            Dupliquer
          </MenuItem>
        )}
      >
        <Button variant="ghost">Page 4 : clic droit ou Maj+F10 (l’appui long du doigt la déplace)</Button>
      </ContextMenu>
      <Note>{done || 'Aucune action choisie.'}</Note>
    </div>
  );
}
