// A link of a message clicked (openspec: add-browser-app; chat-activity, « Liens dans les messages »): a small menu
// against it — open it in the Navigateur (the app opened, or shown, on it) or in a new tab. The keyboard's: its first
// choice focused, ↑ ↓, Échap gives the focus back to the link (FloatingMenu).
import { useState } from 'react';
import { FloatingMenu, MenuItem } from '../../../design';
import { openInBrowser } from '../../browser/open';

/** The menu of a web address of the chat: `ask(href, anchor)` opens it (a plain click), `menu` is rendered by the owner. */
export function useLinkMenu(onBrowser?: () => void) {
  const [target, setTarget] = useState<LinkTarget | null>(null);
  return {
    ask: (href: string, link: HTMLAnchorElement | HTMLElement) => setTarget({ href, link }),
    menu: target && <LinkMenu target={target} onClose={() => setTarget(null)} onBrowser={onBrowser} />,
  };
}

export interface LinkTarget {
  href: string;
  link: HTMLElement;
}

/** `onBrowser`: also called when the Navigateur is chosen (the image viewer closes to show it). */
export function LinkMenu({
  target,
  onClose,
  onBrowser,
}: {
  target: LinkTarget;
  onClose: () => void;
  onBrowser?: () => void;
}) {
  const { href, link } = target;
  return (
    <FloatingMenu anchor={link} onClose={onClose} label="Ouvrir le lien" className="link-menu">
      <MenuItem
        icon="globe"
        onClick={() => {
          openInBrowser(href); // first: it may ask for the tracking, in this click
          onClose();
          onBrowser?.();
        }}
      >
        Ouvrir dans le navigateur intégré
      </MenuItem>
      <MenuItem
        icon="external"
        onClick={() => {
          window.open(href, '_blank', 'noopener,noreferrer');
          onClose();
        }}
      >
        Ouvrir dans un nouvel onglet
      </MenuItem>
    </FloatingMenu>
  );
}
