// L'animation: the strip, its gestures and keys, the one rule (every action on the selection), creating from scratch,
// the layers on a span or mixed into the frames (spec draw-app « Animation : la frise », « … plages et mixage »).
import { Note } from '../../../../../design';
import { RangeExample } from '../figures';
import type { HelpSection } from '../types';

export const ANIMATION_HELP: HelpSection = {
  id: 'animation',
  title: 'L’animation',
  when: p => p.animation !== null,
  body: p => (
    <>
      <p>
        Une animation a sa <b>frise</b> en bas : lecture et pause (Entrée), le numéro de l’image, les miniatures avec
        leur durée, la durée totale. Pour en faire une depuis zéro : « Animation » à la création, ou le rond{' '}
        <b>Animer</b> d’un projet fixe ; un calque « Animation » vide reçoit le pinceau et la gomme, image par image. Un
        GIF importé devient lui aussi un calque animé.
      </p>
      <p>
        Un clic choisit l’image ; <b>Maj + clic</b> choisit la plage de l’image courante à celle-là, sous un crochet
        dont on tire les deux bouts ; « ⋯ » → Tout les prend toutes. Glisser sur la frise la parcourt, la molette va
        d’image en image, « , » et « . » aussi, Début et Fin vont aux bouts. Pendant la lecture, la sélection ne bouge
        pas.
      </p>
      <RangeExample />
      <p>
        <b>Une seule règle</b> : tout ce qui touche au calque animé agit sur la sélection de la frise. Le pinceau et la
        gomme dessinent sur ses images ; « ⋯ » les ajoute (une image vide après la courante), les duplique (la copie
        part de leur contenu : on dessine la suite par-dessus), règle leur durée ou leur vitesse, les inverse, fait un
        aller-retour, en garde une sur deux, garde seulement la sélection ou la supprime (une image reste toujours). La{' '}
        <b>pelure d’oignon</b> montre l’image d’avant en transparence.
      </p>
      <p>
        Un autre calque peut être <b>visible sur la sélection</b> (son « ⋯ ») : il reste un calque modifiable, une barre
        sous son nom montre sa plage, on la règle par ses bouts. Ou bien <b>mixé dans l’animation</b> : il est dessiné
        dans les images choisies, ou toutes, puis quitte la liste ; Annuler le rend.
      </p>
      {p.animation && (
        <Note>
          {p.animation.side} px de côté, {p.animation.frames} images et {p.animation.ms / 1000} secondes au plus ; une
          image dure de {p.animation.delay.min} ms à {p.animation.delay.max / 1000} s.
        </Note>
      )}
    </>
  ),
};
