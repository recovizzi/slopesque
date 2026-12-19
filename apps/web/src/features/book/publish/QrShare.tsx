// The book's QR code in the share block (book-publish « Télécharger et copier le QR code »): the code, which takes the
// focus, in its ContextMenu (a right click, a finger's long press, the Menu key or Shift+F10 on it: « Copier l’image »,
// a line, the three downloads; never the browser's own menu), and « Télécharger le QR code », a MenuButton of the same
// three downloads. Both act on the code shown (its text, its level, its colours) through qr-files.ts; the share block
// holds them together (`useQrShare`) with the hidden link that saves the files.
import { useState } from 'react';
import { Button, ContextMenu, MenuButton, MenuItem, MenuSection, QrCode } from '../../../design';
import type { QrLevel } from '../../../lib/qr';
import { copyQr, QR_FORMATS, saveQr, type QrFormat } from './qr-files';

export const QR_LABEL = 'Code QR du livre';
export const QR_DOWNLOAD = 'Télécharger le QR code';

/** The code's level of error correction: the same for the code shown and for its files. */
const LEVEL: QrLevel = 'M';

/** What the menus do with the code shown. */
export interface QrActions {
  save(format: QrFormat): void;
  copy(): void;
}

/** The code of `url` shared: its file saved named after the book (`book`: its slug), or copied; `holdDrawn` takes the
 *  element that holds the code drawn (its colours are read there), `holdLink` the hidden link that saves a file. */
export function useQrShare(url: string, book: string) {
  const [drawn, holdDrawn] = useState<HTMLDivElement | null>(null);
  const [link, holdLink] = useState<HTMLAnchorElement | null>(null);
  const source = () => ({ text: url, level: LEVEL, drawn });
  const actions: QrActions = {
    save: format => void saveQr(source(), format, book, link),
    copy: () => void copyQr(source()),
  };
  return { holdDrawn, holdLink, actions };
}

/** The three downloads, each closing its menu as it acts. */
function Downloads({ actions, close }: { actions: QrActions; close: () => void }) {
  return QR_FORMATS.map(({ format, label }) => (
    <MenuItem key={format} icon="download" onClick={() => (close(), actions.save(format))}>
      {label}
    </MenuItem>
  ));
}

/** The code shown, focusable, with its menu. */
export function QrShareCode({
  url,
  hold,
  actions,
}: {
  url: string;
  hold: (el: HTMLDivElement | null) => void;
  actions: QrActions;
}) {
  return (
    <ContextMenu
      label={QR_LABEL}
      items={close => (
        <>
          <MenuSection title="QR code">
            <MenuItem icon="copy" onClick={() => (close(), actions.copy())}>
              Copier l’image
            </MenuItem>
          </MenuSection>
          <MenuSection title="Télécharger">
            <Downloads actions={actions} close={close} />
          </MenuSection>
        </>
      )}
    >
      <div ref={hold} className="mph-pub-qr" tabIndex={0}>
        <QrCode value={url} label={QR_LABEL} level={LEVEL} size={136} />
      </div>
    </ContextMenu>
  );
}

/** « Télécharger le QR code »: PNG, JPG or SVG, in a menu above it (the share block ends the window). */
export function QrDownload({ actions }: { actions: QrActions }) {
  return (
    <MenuButton
      label={QR_DOWNLOAD}
      side="top"
      trigger={(open, toggle) => (
        <Button variant="ghost" size="sm" icon="download" aria-haspopup="menu" aria-expanded={open} onClick={toggle}>
          {QR_DOWNLOAD}
        </Button>
      )}
    >
      {close => <Downloads actions={actions} close={close} />}
    </MenuButton>
  );
}
