// ?kit: what opens over the rest — a Popover holding a Menu, and a Modal (its buttons: ModalButtons).
import { useState } from 'react';
import { Button, IconButton, Menu, MenuItem, Modal, ModalButtons, Note, Popover } from '../../../design';

export const title = 'Popover, Menu, Modal';
export const order = 90;

export default function Overlays() {
  const [menu, setMenu] = useState(false),
    [modal, setModal] = useState(false);
  const close = () => setMenu(false);
  return (
    <>
      <div className="kit-row">
        <Popover
          open={menu}
          onClose={close}
          className="plus-wrap"
          trigger={
            <IconButton
              icon="plus"
              label="Fichier, sticker, GIF, emoji"
              aria-haspopup="menu"
              aria-expanded={menu}
              onClick={() => setMenu(!menu)}
            />
          }
        >
          <Menu className="plus-menu" label="Ajouter">
            <MenuItem icon="file" onClick={close}>
              Fichier
            </MenuItem>
            <MenuItem icon="sticker" onClick={close}>
              Sticker
            </MenuItem>
            <MenuItem icon="gif" onClick={close}>
              GIF
            </MenuItem>
          </Menu>
        </Popover>
        <Button variant="ghost" onClick={() => setModal(true)}>
          Ouvrir une fenêtre
        </Button>
      </div>
      {modal && (
        <Modal title="Retirer ce salon de ta liste ?" onClose={() => setModal(false)} closeButton>
          <Note>Il n'est pas supprimé du serveur.</Note>
          <ModalButtons>
            <Button variant="ghost" onClick={() => setModal(false)}>
              Annuler
            </Button>
            <Button variant="danger-fill" onClick={() => setModal(false)}>
              Retirer
            </Button>
          </ModalButtons>
        </Modal>
      )}
    </>
  );
}
