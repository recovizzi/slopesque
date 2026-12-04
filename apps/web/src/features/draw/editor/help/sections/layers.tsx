// Calques, mixer, combiner, pixelliser. A first text with its examples; the layers' package (2.17–2.19) completes it.
import { Combines, MixExample } from '../figures';
import type { HelpSection } from '../types';

export const LAYERS_HELP: HelpSection = {
  id: 'layers',
  title: 'Calques, mixer et combiner',
  body: p => (
    <>
      <p>
        Dans le panneau : un clic choisit un calque, Maj + clic en ajoute, l’œil le cache, le cadenas le garde en place.
      </p>
      {(p.mix.vector || p.mix.raster) && (
        <>
          <p>
            Choisis plusieurs calques, puis <b>Mixer</b> : des vecteurs donnent <b>un vecteur</b> qui garde tous ses
            points et ses couleurs ; dès qu’il y a une image ou de l’encre, le résultat est <b>une image</b>. Il reste
            exactement à sa place.
          </p>
          <MixExample />
        </>
      )}
      {p.mix.booleans && (
        <>
          <p>
            Entre vecteurs, <b>Combiner</b> fait une seule forme :
          </p>
          <Combines />
        </>
      )}
    </>
  ),
};
