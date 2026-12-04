// The look of the selection's handles on Fabric's objects (its colours: the theme's, read from the tokens).
import type { EngineTheme } from '../engine/types';

export function handles(theme: EngineTheme) {
  return {
    borderColor: theme.accent,
    cornerColor: theme.handle,
    cornerStrokeColor: theme.accent,
    cornerStyle: 'circle' as const,
    transparentCorners: false,
    cornerSize: 11,
    borderScaleFactor: 1.5,
    padding: 2,
  };
}
