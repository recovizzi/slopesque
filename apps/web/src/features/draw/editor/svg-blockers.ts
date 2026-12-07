// Why a work cannot be an SVG, as the export window says it (the model gives the codes).
import type { SvgBlocker } from '@slopesque/draw';

export const SVG_BLOCKER_TEXT: Readonly<Record<SvgBlocker, string>> = {
  animation: 'Une animation ne passe pas en SVG',
  image: 'Une image ne passe pas en SVG',
  zone: 'Une zone floue ne passe pas en SVG',
  comp: 'Une composition ne passe pas en SVG',
  glass: 'L’effet Vitré ne passe pas en SVG',
  grain: 'L’effet Grain ne passe pas en SVG',
  effect: 'Un effet ne passe pas en SVG',
};
