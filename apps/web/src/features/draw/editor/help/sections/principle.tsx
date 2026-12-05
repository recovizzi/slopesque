// « Le principe »: always the first section, before the tools.
import { Note } from '../../../../../design';
import type { HelpSection } from '../types';

export const PRINCIPLE_HELP: HelpSection = {
  id: 'principle',
  title: 'Le principe',
  body: p => (
    <>
      <p>
        Chaque élément est <b>un calque</b> : une forme, un texte, une image, des traits. Tout reste reprenable : on
        déplace, tourne, recolore et modifie, même longtemps après.
      </p>
      <p>
        <b>{p.limits.layers} calques au plus.</b>
        {p.mix.vector || p.mix.raster ? ' Au-delà, on mixe : plusieurs calques deviennent un seul.' : ''} Annuler
        revient {p.limits.history} pas en arrière
        {p.limits.keptHistory > 0
          ? ` ; les ${p.limits.keptHistory} derniers restent avec le dessin, même après l’avoir fermé.`
          : '.'}
      </p>
      {(p.imports.paste || p.imports.drop) && (
        <p>
          Colle (Ctrl+V) ou dépose une image : elle devient un calque. Un SVG garde ses formes, ses textes —
          modifiables, dans la police de Dessin la plus proche — et ses images intégrées ; le reste est laissé de côté
          et compté. Un projet pèse <b>{Math.round(p.limits.projectBytes / (1024 * 1024))} Mo au plus</b> : ce qui le
          ferait dépasser est refusé.
        </p>
      )}
      <p>
        Le bouton de <b>thème</b>, à gauche d’Aide, passe l’interface de <b>sombre</b> à <b>givrée</b> (un verre clair)
        et inversement ; le choix reste sur cet appareil.
      </p>
      <Note>Les raccourcis n’agissent que lorsque Dessin a le focus, jamais pendant que tu écris ailleurs.</Note>
    </>
  ),
};
