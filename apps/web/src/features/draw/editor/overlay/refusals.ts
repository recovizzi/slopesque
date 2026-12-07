// The limits' words, pure (spec « Calques », « Pinceau et calque d'encre », « Animation »): what the model's refusals say.
import type { Refusal } from '@slopesque/draw';

/** A refusal in a few words (null: nothing to say). */
export function refusalLabel(r: Refusal): string | null {
  switch (r.kind) {
    case 'layers':
      return `${r.limit} calques au plus (${r.count}/${r.limit})`;
    case 'allLayers':
      return `${r.limit} calques au plus dans le projet (${r.count}/${r.limit})`;
    case 'inkStrokes':
      return `${r.limit} traits au plus (${r.count}/${r.limit})`;
    case 'frames':
      return `${r.limit} images au plus`;
    case 'duration':
      return `${r.limit / 1000} s au plus`;
    case 'side':
      return `${r.limit} px au plus pour une animation`;
    case 'bytes':
      return `Ce projet dépasse ${Math.round(r.limit / (1024 * 1024))} Mo.`;
    case 'depth':
      return `${r.limit} niveaux de composition au plus`;
    case 'steps':
      return `${r.limit} étapes au plus`;
    case 'between':
      return 'Image intermédiaire — modifiez le Début ou la Fin';
    case 'locked':
      return 'Un calque est verrouillé';
    case 'spans':
      return 'Plages différentes';
    case 'stillLevel':
      return 'Un calque animé se colle dans une animation';
    case 'animation':
    case 'comp':
      return null;
  }
}

/** A refusal's reason for a greyed control: its words, or « Impossible ici » when it has none. */
export function refusalReason(r: Refusal): string {
  return refusalLabel(r) ?? 'Impossible ici';
}
