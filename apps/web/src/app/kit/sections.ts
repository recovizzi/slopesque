// The sections of the ?kit page, found by their files: every `.tsx` in a layer's folder of app/kit/ is one section
// (import.meta.glob, as Vite builds it), so adding a section is adding its file, with no list to edit. A section file
// exports `title` (its heading), its demonstration as `default` (a component), and may export `order` (its rank in its
// layer, 50 by default; then by file name). Its id (`<layer>-<file>`, in kebab case: `primitives-buttons`) is the
// section's `data-kit` attribute, and the name of its screenshots (tests/e2e/kit.mjs). A helper of a layer that is
// no section is a `.ts` file, or lives in app/kit/parts.tsx.
import type { ComponentType } from 'react';

/** The layers of the page, in their order, with their headings: design/'s layers, then the card table's pieces and the
 *  Sondage's composer (openspec: add-poll-app). */
export const LAYERS = [
  { id: 'tokens', title: 'Jetons' },
  { id: 'primitives', title: 'Primitives' },
  { id: 'composites', title: 'Composites' },
  { id: 'game', title: 'Pièces de jeu' },
  { id: 'cards', title: 'Table de cartes' },
  { id: 'poll', title: 'Sondage (application)' },
] as const;
type KitLayer = (typeof LAYERS)[number]['id'];

interface SectionModule {
  title: string;
  order?: number;
  default: ComponentType;
}
interface KitSection {
  id: string;
  layer: KitLayer;
  title: string;
  order: number;
  file: string;
  Demo: ComponentType;
}

const modules = import.meta.glob<SectionModule>('./*/*.tsx', { eager: true });
const kebab = (s: string) => s.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();

/** Every section, in the order of the page (layer, then `order`, then file name). */
export const SECTIONS: KitSection[] = Object.entries(modules)
  .map(([path, m]) => {
    const [, layer, file] = path.match(/^\.\/([^/]+)\/([^/]+)\.tsx$/)!;
    if (!LAYERS.some(l => l.id === layer)) throw new Error(`app/kit/${layer}/ is not a layer of the ?kit page`);
    return {
      id: `${layer}-${kebab(file)}`,
      layer: layer as KitLayer,
      title: m.title,
      order: m.order ?? 50,
      file,
      Demo: m.default,
    };
  })
  .sort(
    (a, b) =>
      LAYERS.findIndex(l => l.id === a.layer) - LAYERS.findIndex(l => l.id === b.layer) ||
      a.order - b.order ||
      a.file.localeCompare(b.file),
  );
