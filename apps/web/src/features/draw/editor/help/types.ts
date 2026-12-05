// A section of the help window beyond the tools' (those come from the registry): the principle, the layers and the
// mixing, the colours and effects, the grid, the animation, the export. One file each in sections/, listed in
// sections.tsx — the extension point: a package that has something to explain adds its section and one line there.
import type { ReactNode } from 'react';
import type { EditorProfile } from '@slopesque/draw';

export interface HelpSection {
  id: string;
  title: string;
  /** Shown only when this profile has what it explains (absent: always). */
  when?(profile: EditorProfile): boolean;
  /** What the section says, French; the drawn examples are in figures.tsx. */
  body(profile: EditorProfile): ReactNode;
}
