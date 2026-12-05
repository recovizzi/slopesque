// Pot de peinture (G; spec « Pot, pipette, toile, zone floue »): a click puts the primary colour inside what it
// touches — a shape, the piece of a vector under it, a text, an ink stroke — or on the canvas' background when it
// touches nothing; never in a picture (no flood fill in an image), never on a locked layer (the model's bucketFill:
// exact hits). Alt: the eyedropper (Maj + Alt: the secondary).
import { bucketFill } from '@slopesque/draw';
import { colourPicker, type ColourPick } from './eyedropper';
import { defineTool, type PointerTool, type ToolContext } from './types';

function bucketSession(ctx: ToolContext<object>): PointerTool {
  let pick: ColourPick | null = null;
  return {
    down(e) {
      if (e.alt) {
        pick = colourPicker(ctx, e.shift ? 'secondary' : 'primary');
        return pick.at(e.p);
      }
      const doc = ctx.doc();
      ctx.apply(bucketFill(doc, e.p, doc.palette.primary));
    },
    move: e => pick?.at(e.p),
    up() {
      pick?.done();
      pick = null;
    },
    cancel: () => void (pick = null),
  };
}

export const bucketTool = defineTool({
  id: 'bucket',
  label: 'Pot de peinture',
  icon: 'bucket',
  group: 'rare',
  keys: [{ key: 'g', label: 'Pot de peinture' }],
  defaults: {},
  engine: { kind: 'pointer', cursor: 'crosshair' },
  pointer: bucketSession,
  help: {
    body: (
      <p>
        Un clic met la couleur principale à l’intérieur de ce qu’il touche : une forme, un morceau de vecteur, un texte,
        un trait ; à côté de tout, le fond de la planche. Une image ne se remplit pas. Avec « Aucune » en principale, il
        vide l’intérieur (ou rend le fond transparent). Alt + clic prend la couleur sous le pointeur.
      </p>
    ),
  },
});
