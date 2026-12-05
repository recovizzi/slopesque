// ?kit: Slider — on a light surface and on the glass, with its visible label or compact (the label only said); click
// the value to type it (Enter or leaving it: clamped to the bounds; Escape: given up).
import { useState } from 'react';
import { Glass, Slider } from '../../../design';

export const title = 'Slider';
export const order = 75;

export default function Sliders() {
  const [size, setSize] = useState(12),
    [opacity, setOpacity] = useState(80),
    [zoom, setZoom] = useState(1.5);
  return (
    <div className="kit-col">
      <Slider label="Épaisseur" min={1} max={100} unit=" px" value={size} onChange={setSize} />
      <Slider label="Zoom" min={1} max={3} step={0.01} unit="×" value={zoom} onChange={setZoom} />
      <Slider label="Opacité" min={0} max={100} unit=" %" value={opacity} disabled onChange={setOpacity} />
      <div className="kit-dark">
        <Glass className="kit-glass-box kit-row">
          <Slider label="Épaisseur" min={1} max={100} unit=" px" value={size} onChange={setSize} />
          <Slider label="Épaisseur" compact min={1} max={100} unit=" px" value={size} onChange={setSize} />
        </Glass>
      </div>
    </div>
  );
}
