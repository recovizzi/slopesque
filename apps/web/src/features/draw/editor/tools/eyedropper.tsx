// Pipette (I; spec « Pot, pipette, toile, zone floue »): the colour shown under the pointer — what the canvas
// paints there, every layer, mask and zone included — becomes the primary (Alt or Maj: the secondary; taken from a
// colour's swatches: that colour, its `role` option); dragging
// follows the pointer, the release keeps it among the recent colours, the whole pick one step. Alt with the brush or
// the bucket does the same without leaving them (`colourPicker`).
import { colourParts, rememberColour, setColour, type ColourRole, type Pt } from '@slopesque/draw';
import { defineTool, type PointerTool, type ToolContext, type ToolDef } from './types';

/** A pick under way: each point gives its colour to the role; `done` closes the step. */
export interface ColourPick {
  at(p: Pt): void;
  done(): void;
}

export function colourPicker<O extends object>(ctx: ToolContext<O>, role: ColourRole): ColourPick {
  const gesture = `eyedropper:${role}`;
  let picked = false;
  return {
    at(p) {
      const c = ctx.sample(p);
      if (!c) return;
      picked = true;
      // a fully transparent pixel is « Aucune »
      ctx.apply(setColour(ctx.doc(), role, colourParts(c).a === 0 ? null : c), { gesture });
    },
    done() {
      if (picked) ctx.apply(rememberColour(ctx.doc(), ctx.doc().palette[role]), { gesture });
      ctx.endGesture();
    },
  };
}

/** The colour the Pipette takes without Alt or Maj: the primary (I), or the one whose swatches chose it. */
export interface EyedropperOptions {
  role: ColourRole;
}

function eyedropperSession(ctx: ToolContext<EyedropperOptions>): PointerTool {
  let pick: ColourPick | null = null;
  return {
    down(e) {
      pick = colourPicker(ctx, e.alt || e.shift ? 'secondary' : ctx.options().role);
      pick.at(e.p);
    },
    move: e => pick?.at(e.p),
    up() {
      pick?.done();
      pick = null;
    },
    cancel: () => void (pick = null),
  };
}

export const eyedropperTool: ToolDef<EyedropperOptions> = defineTool<EyedropperOptions>({
  id: 'eyedropper',
  label: 'Pipette',
  icon: 'eyedropper',
  group: 'rare',
  keys: [{ key: 'i', label: 'Pipette', options: { role: 'primary' } }],
  defaults: { role: 'primary' },
  engine: { kind: 'pointer', cursor: 'crosshair' },
  pointer: eyedropperSession,
  help: {
    body: (
      <p>
        Un clic prend la couleur sous le pointeur pour la principale ; Alt + clic (ou Maj + clic) pour la secondaire.
        Prise depuis le nuancier d’une couleur, la pipette prend cette couleur-là. Glisser suit le pointeur. Avec le
        pinceau ou le pot, Alt + clic fait de même sans changer d’outil.
      </p>
    ),
  },
});
