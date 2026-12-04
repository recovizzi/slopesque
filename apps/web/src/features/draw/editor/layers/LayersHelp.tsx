// The help's sections about the layers (spec « Aide », « Calques », « Mixer, combiner, pixelliser »), for the help
// window (overlay/HelpWindow.tsx): the panel and its gestures, then mixing, combining and pixelising — as the profile
// allows them — with their drawn examples; and the layers' shortcuts, for the window's list.
import { RulesSection } from '../../../../design';
import { useEditor } from '../store/context';
import { CombineExamples, MixExample } from './HelpFigures';

/** The layers' shortcuts, as the help lists them. */
export const LAYER_SHORTCUTS: readonly [string, string][] = [
  ['Ctrl+E', 'Mixer les calques choisis'],
  ['F2', 'Renommer le calque'],
  ['Alt+↑, Alt+↓', 'Monter, descendre le calque'],
];

export function LayersHelp() {
  const limit = useEditor(s => s.profile.limits.layers);
  const mix = useEditor(s => s.profile.mix);
  return (
    <>
      <RulesSection title="Les calques">
        <p>
          Chaque élément est un calque : une forme, un vecteur, un texte, une image, de l’encre (tes traits).{' '}
          <b>{limit} calques au plus</b> ; au-delà, on mixe ou on supprime.
        </p>
        <p>
          Dans le panneau : un clic choisit un calque, Maj ou Ctrl + clic en ajoute ; la poignée le glisse plus haut ou
          plus bas (Alt+↑ / ↓) ; un double-clic ou F2 le renomme ; l’œil le cache, le cadenas le fige. « ⋯ » ouvre ses
          actions : dupliquer, monter, descendre, renommer, supprimer, et pour une image, bloquer ou débloquer ses
          proportions. Dans un panneau étroit, la pastille « Calques » ouvre le panneau.
        </p>
      </RulesSection>
      {(mix.vector || mix.raster || mix.booleans) && (
        <RulesSection title="Mixer, combiner, pixelliser">
          {(mix.vector || mix.raster) && (
            <>
              <p>
                Choisis plusieurs calques, puis « ⋯ » → <b>Mixer</b> (Ctrl+E) : ils deviennent un seul calque,
                exactement à leur place. Des formes, des vecteurs et de l’encre donnent <b>un vecteur</b> qui garde tous
                ses points et ses couleurs ; une image, un gommage, un flou ou des opacités différentes donnent{' '}
                <b>une image</b>. Les calques cachés restent à part.
              </p>
              <MixExample />
            </>
          )}
          {mix.booleans && (
            <>
              <p>
                Entre vecteurs, <b>Combiner</b> fait une seule forme, aux couleurs du calque du dessus :
              </p>
              <CombineExamples />
            </>
          )}
          {mix.raster && (
            <p>
              <b>Pixelliser</b> fait d’un calque une image à sa place, son angle gardé : le gommage et les effets y sont
              cuits.
            </p>
          )}
        </RulesSection>
      )}
    </>
  );
}
