// The layers and their panel; then mixing, combining and pixelising, as the profile allows them, with their drawn
// examples (spec « Aide », « Calques », « Mixer, combiner, pixelliser »).
import { Combines, MixExample } from '../figures';
import type { HelpSection } from '../types';

export const LAYERS_HELP: HelpSection = {
  id: 'layers',
  title: 'Les calques',
  body: p => (
    <>
      <p>
        Chaque élément est un calque : une forme, un vecteur, un texte, une image, de l’encre (tes traits).{' '}
        <b>{p.limits.layers} calques au plus</b> ; au-delà, on mixe ou on supprime.
      </p>
      <p>
        Dans le panneau : un clic choisit un calque, Maj ou Ctrl + clic en ajoute ; la poignée le glisse plus haut ou
        plus bas (Alt+↑ / ↓) ; un double-clic ou F2 le renomme ; l’œil le cache, le cadenas le fige. « ⋯ » ouvre ses
        actions : dupliquer, monter, descendre, renommer, supprimer, et pour une image, bloquer ou débloquer ses
        proportions. Dans un panneau étroit, la pastille « Calques » ouvre le panneau.
      </p>
    </>
  ),
};

export const MIX_HELP: HelpSection = {
  id: 'mix',
  title: 'Mixer, combiner, pixelliser',
  when: p => p.mix.vector || p.mix.raster || p.mix.booleans,
  body: p => (
    <>
      {(p.mix.vector || p.mix.raster) && (
        <>
          <p>
            Choisis plusieurs calques, puis « ⋯ » → <b>Mixer</b> (Ctrl+E) : ils deviennent un seul calque, exactement à
            leur place. Des formes, des vecteurs et de l’encre donnent <b>un vecteur</b> qui garde tous ses points et ses
            couleurs ; une image, un gommage, un flou ou des opacités différentes donnent <b>une image</b>. Les calques
            cachés restent à part.
          </p>
          <MixExample />
        </>
      )}
      {p.mix.booleans && (
        <>
          <p>
            Entre vecteurs, <b>Combiner</b> fait une seule forme, aux couleurs du calque du dessus :
          </p>
          <Combines />
        </>
      )}
      {p.mix.raster && (
        <p>
          <b>Pixelliser</b> fait d’un calque une image à sa place, son angle gardé : le gommage et les effets y sont
          cuits.
        </p>
      )}
    </>
  ),
};
