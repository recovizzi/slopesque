// The colours and the effects (spec « Aide », « Couleurs », « Couleur avancée »).
import type { HelpSection } from '../types';

export const COLOURS_HELP: HelpSection = {
  id: 'colours',
  title: 'Couleurs et effets',
  body: p => (
    <>
      <p>
        Deux couleurs, comme dans Paint : la <b>principale</b> (devant) remplit les formes et sert au pinceau et au pot
        ; la <b>secondaire</b> (derrière) fait les contours et les textes. Un clic sur l’une ouvre le nuancier : le
        sélecteur, 16 couleurs rapides, les 8 dernières, la pipette et le code. Avec des calques choisis, la couleur les
        recolore aussitôt (un seul pas à annuler).
      </p>
      <p>
        <b>Aucune</b> (le damier barré de rouge, juste à gauche de la pipette) vaut pour les deux couleurs : en
        principale, une forme ou un vecteur n’a pas d’intérieur ; en secondaire, pas de contour (les deux à la fois sont
        permis : la forme ne se voit plus que choisie). Le pot avec « Aucune » vide l’intérieur de ce qu’il touche, ou
        rend le fond transparent. Le pinceau et le texte, qui ont besoin d’une encre, prennent l’autre couleur (le noir
        si les deux sont « Aucune »). Prise sur un pixel transparent, la pipette donne « Aucune ».
      </p>
      <p>
        <kbd>X</kbd> échange les deux couleurs. <kbd>D</kbd> met noir et blanc en gardant les couleurs d’avant ; le
        bouton reste enfoncé, et <kbd>D</kbd> encore les rend.
      </p>
      {p.effects.length > 0 && (
        <p>
          Un <b>double-clic</b> sur une couleur ouvre la couleur avancée : le code avec l’opacité et les effets des
          calques choisis — <b>Ombre</b> (flou, décalage, couleur), <b>Dégradé</b> (de la principale à la secondaire,
          selon un angle, ou radial), <b>Flou</b>, <b>Vitré</b> (un verre dépoli : ce qui est sous une forme, un texte
          ou un trait est flouté selon sa force, et teinté de sa couleur à son opacité — un rectangle blanc à 40 %
          devient une vitre) et <b>Grain</b> (un bruit fixe sur le calque, d’intensité et de taille réglables). L’aperçu
          sur le damier suit les réglages ; « Appliquer » les pose. Un effet reste réglable : rouvrez la couleur avancée
          avec le calque choisi. Ombre, dégradé et flou passent en SVG ; Vitré et Grain sont des effets de pixels :
          Mixer les cuit, et le SVG est grisé.
        </p>
      )}
    </>
  ),
};
