// Les couleurs et les effets. A first text; the colours' package (2.15–2.16) completes it.
import type { HelpSection } from '../types';

export const COLOURS_HELP: HelpSection = {
  id: 'colours',
  title: 'Les couleurs',
  body: p => (
    <>
      <p>
        Deux couleurs, comme dans Paint : la <b>principale</b> (l’intérieur des formes, le pinceau, le pot) et la{' '}
        <b>secondaire</b> (les contours, le texte). Un clic : le nuancier.
        {p.effects.length > 0 && ' Un double-clic : la couleur avancée, avec l’opacité et les effets.'}
      </p>
      <p>
        <kbd>X</kbd> les échange. <kbd>D</kbd> met noir et blanc ; <kbd>D</kbd> encore rend les couleurs d’avant.
      </p>
    </>
  ),
};
