// L'animation (a GIF, the frame strip).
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
        Un GIF devient un calque animé ; la frise des images apparaît en bas. Un autre calque peut être{' '}
        <b>visible sur une plage</b> (il reste à part) ou être <b>mixé dans l’animation</b> (dessiné dans ses images).
      </p>
      <RangeExample />
      {p.animation && (
        <Note>
          {p.animation.side} px de côté, {p.animation.frames} images et {p.animation.ms / 1000} secondes au plus.
        </Note>
      )}
    </>
  ),
};
