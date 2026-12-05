// ?kit: an overlay's controls (openspec add-draw-app, ui-library « Hauteur de contrôle d'un habillage », « Indicateur
// qui glisse »), over a dark sample: one control height (36 px) — a ghost and a primary Button
// tone="glass", two IconButton size="lg" round on the glass, a Toolbar size="lg" —; the gliding accent round of a
// Toolbar glide, in a column (the tools) and in a row (the shapes), and of a Segmented tone="glass" in a glass bar.
import { useState } from 'react';
import { Button, Glass, IconButton, Segmented, Toolbar, type IconName } from '../../../design';
import { KitItem } from '../parts';

export const title = 'Habillage';
export const order = 94;

const TOOLS: [IconName, string][] = [
  ['cursor', 'Sélection (V)'],
  ['directSelect', 'Points (A)'],
  ['penTool', 'Plume (P)'],
  ['brush', 'Pinceau (B)'],
  ['eraser', 'Gomme (E)'],
  ['shapeRect', 'Formes (R)'],
  ['textTool', 'Texte (T)'],
];
const SHAPES: [IconName, string][] = [
  ['shapeRect', 'Rectangle'],
  ['shapeEllipse', 'Ellipse'],
  ['shapeTriangle', 'Triangle'],
  ['shapePolygon', 'Polygone'],
  ['shapeStar', 'Étoile'],
  ['shapeHeart', 'Cœur'],
  ['shapeBubble', 'Bulle'],
  ['shapeArrow', 'Flèche'],
];
const POINTS = [
  { value: 'corner', label: 'Angle' },
  { value: 'smooth', label: 'Lisse' },
  { value: 'sym', label: 'Symétrique' },
] as const;

function Choices({ items, label, vertical }: { items: [IconName, string][]; label: string; vertical?: boolean }) {
  const [on, setOn] = useState(items[0]![0]);
  return (
    <Toolbar label={label} tone="glass" size="lg" orientation={vertical ? 'vertical' : undefined} glide>
      {items.map(([icon, name]) => (
        <IconButton key={icon} icon={icon} label={name} tip pressed={on === icon} onClick={() => setOn(icon)} />
      ))}
    </Toolbar>
  );
}

export default function Overlay() {
  const [point, setPoint] = useState<(typeof POINTS)[number]['value']>('smooth');
  return (
    <div className="kit-dark kit-overlay">
      <KitItem label="une hauteur : Button tone glass (ghost, primary), IconButton lg rond, Toolbar lg">
        <div className="kit-overlay-row">
          <Button tone="glass" variant="ghost" icon="layers">
            Calques 7/10
          </Button>
          <Toolbar label="Historique" tone="glass" size="lg">
            <IconButton icon="undo" label="Annuler" tip />
            <IconButton icon="redo" label="Rétablir" tip disabled />
          </Toolbar>
          <Button tone="glass" icon="check">
            Enregistrer
          </Button>
          <IconButton icon="info" label="Aide" size="lg" shape="round" tone="glass" tip />
          <IconButton icon="close" label="Fermer" size="lg" shape="round" tone="glass" tip />
        </div>
      </KitItem>
      <div className="kit-overlay-row">
        <KitItem label="Toolbar glide, en colonne">
          <Choices items={TOOLS} label="Outils" vertical />
        </KitItem>
        <div className="kit-overlay-col">
          <KitItem label="Toolbar glide, en rangée">
            <Choices items={SHAPES} label="Formes" />
          </KitItem>
          <KitItem label="Segmented tone glass, dans une barre de verre">
            <Glass className="kit-overlay-bar">
              Point
              <Segmented tone="glass" label="Type de point" value={point} onChange={setPoint} options={[...POINTS]} />
            </Glass>
          </KitItem>
        </div>
      </div>
    </div>
  );
}
