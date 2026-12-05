// The help's sections after the tools', in order (see types.ts): add a section = its file in sections/ + one line here.
// The help window filters them by the profile (`when`) and ends with the shortcuts.
import type { HelpSection } from './types';
import { ANIMATION_HELP } from './sections/animation';
import { COLOURS_HELP } from './sections/colours';
import { COMPOSITION_HELP } from './sections/composition';
import { EVOLUTION_HELP } from './sections/evolution';
import { EXPORT_HELP } from './sections/export';
import { GRID_HELP } from './sections/grid';
import { LAYERS_HELP, MIX_HELP } from './sections/layers';

export const HELP_SECTIONS: readonly HelpSection[] = [
  LAYERS_HELP,
  MIX_HELP,
  COLOURS_HELP,
  GRID_HELP,
  ANIMATION_HELP,
  EVOLUTION_HELP,
  COMPOSITION_HELP,
  EXPORT_HELP,
];
