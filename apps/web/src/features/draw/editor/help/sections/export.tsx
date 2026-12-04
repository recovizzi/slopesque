// Exporter et envoyer.
import type { HelpSection } from '../types';

export const EXPORT_HELP: HelpSection = {
  id: 'export',
  title: 'Exporter et envoyer',
  body: () => (
    <p>
      Le rond « envoyer » : le chat, les stickers ou les emoji du salon, ou un fichier à télécharger (PNG, WebP, et SVG
      quand tout est vectoriel).
    </p>
  ),
};
