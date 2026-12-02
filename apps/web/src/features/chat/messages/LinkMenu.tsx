// A link of a message clicked (openspec: add-browser-app; chat-activity, « Liens dans les messages »): a small menu
// against it — open it in the Navigateur (the app opened, or shown, on it) or in a new tab. The keyboard's: its first
// choice focused, ↑ ↓, Échap gives the focus back to the link (FloatingMenu).
import { FloatingMenu, MenuItem } from '../../../design';
import { openInBrowser } from '../../browser/open';

export interface LinkTarget {
  href: string;
  link: HTMLAnchorElement;
}

export function LinkMenu({ target, onClose }: { target: LinkTarget; onClose: () => void }) {
  const { href, link } = target;
  return (
    <FloatingMenu anchor={link} onClose={onClose} label="Ouvrir le lien" className="link-menu">
      <MenuItem
        icon="globe"
        onClick={() => {
          openInBrowser(href); // first: it may ask for the tracking, in this click
          onClose();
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
