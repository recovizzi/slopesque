// L'animation: the strip, its gestures and keys, the one rule (every action on the scope, chosen in the strip's « ⋯ »;
// new layers on it), « Aussi sur », creating from scratch, the layers on a span or mixed into the frames (spec draw-app « Animation : la frise », « … plages et mixage »).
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
        dont on tire les deux bouts. Glisser sur la frise la parcourt, la molette va d’image en image, « , » et « . »
        aussi, Début et Fin vont aux bouts. Quand une miniature a le focus (Tab), ← et → vont d’une image à l’autre,
        Début et Fin aux bouts, Maj+← / → étendent la sélection. Pendant la lecture, la sélection ne bouge pas.
      </p>
      <RangeExample />
      <p>
        <b>Une seule règle</b> : tout ce qui touche au calque animé agit sur la <b>portée</b>, choisie en tête du « ⋯ »
        de la frise (« Appliquer à ») : <b>Image</b> (l’image courante), <b>Sélection</b> (les images choisies : c’est
        le choix de départ) ou <b>Toutes</b> ; un petit badge la rappelle quand ce n’est pas Sélection. Un{' '}
        <b>nouveau calque</b> (dessiné, collé, importé) est visible sur la portée ; un calque collé qui évolue se voit
        aussi sur toute son évolution. Le pinceau et la gomme dessinent sur ses images ; « ⋯ » les ajoute (une image
        vide après la courante), les duplique (la copie part de leur contenu : on dessine la suite par-dessus), règle
        leur durée ou leur vitesse, puis, sous <b>Ordre</b>, les inverse, fait un aller-retour, en garde une sur deux ;
        il garde seulement ces images ou les supprime (une image reste toujours). La <b>pelure d’oignon</b> montre
        l’image d’avant en transparence.
      </p>
      <p>
        <b>Aussi sur</b> : après un trait, un « Mixer dans l’animation » ou une durée posés sur moins d’images que la
        sélection, une pastille au-dessus de la frise propose de refaire <b>la même chose</b> sur les images qui
        manquent (la sélection, ou toutes) : un pas d’annulation chacune, les images touchées sont cerclées un instant.
        Elle disparaît à l’action suivante.
      </p>
      <p>
        Un autre calque est <b>visible sur</b> des images (son « ⋯ » : « Visible sur … », celles de la portée) : il
        reste un calque modifiable, une barre sous son nom montre sa plage, on la règle par ses poignées (glisser, ← →).
        Ou bien <b>mixé dans l’animation</b> (« ⋯ », section Animation) : il est dessiné dans le calque animé, sur les
        images de la portée, puis quitte la liste ; un calque qui évolue y est dessiné sur{' '}
        <b>toutes les images de son évolution</b>, dans son état de chacune (le libellé dit lesquelles). Annuler le
        rend. Rien à voir avec <b>Mixer</b> (Ctrl+E, section Calque), qui fait un seul calque des calques choisis.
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
