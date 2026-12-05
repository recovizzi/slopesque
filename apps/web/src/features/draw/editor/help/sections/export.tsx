// Exporter et envoyer: the outputs, and an animation's downloads (spec draw-app « Exporter et envoyer », « Télécharger »).
import type { HelpSection } from '../types';

export const EXPORT_HELP: HelpSection = {
  id: 'export',
  title: 'Exporter et envoyer',
  body: () => (
    <>
      <p>
        Le rond « envoyer » : le chat, les stickers ou les emoji du salon, ou un fichier à télécharger (PNG, WebP, et
        SVG quand tout est vectoriel).
      </p>
      <p>
        Une animation part en <b>WebP animé</b>. Elle se télécharge aussi en <b>APNG</b> (un PNG animé, sans perte, plus
        lourd), en <b>GIF</b> (256 couleurs, transparence d’un bit ; <b>tramé</b> par défaut pour adoucir les dégradés,
        l’interrupteur « Tramage » l’enlève) ou en image fixe : l’image courante en PNG ou en WebP. Une visionneuse
        d’images peut ne montrer que la première image d’un WebP animé : un navigateur le lit animé.
      </p>
    </>
  ),
};
