// ?kit: VolumeGauge — vertical (as under the header's speaker) and laid flat (as in the settings), at rest, muted (its
// value in red, the level dimmed), and grown (as near the pointer: its --gauge-size set to the grown thickness).
import { useState } from 'react';
import { cssVars, VolumeGauge } from '../../../design';
import { KitItem } from '../parts';

export const title = 'VolumeGauge';
export const order = 72;

export default function VolumeGauges() {
  const [v, setV] = useState(70);
  return (
    <>
      <div className="kit-row">
        <KitItem label="verticale">
          <VolumeGauge label="Volume" value={v} onChange={setV} />
        </KitItem>
        <KitItem label="coupée">
          <VolumeGauge label="Volume coupé" value={v} onChange={setV} muted />
        </KitItem>
        <KitItem label="près du pointeur">
          <VolumeGauge label="Volume grossi" value={35} onChange={setV} style={cssVars({ 'gauge-size': '10px' })} />
        </KitItem>
      </div>
      <div className="kit-col">
        <VolumeGauge label="Volume couché" orientation="horizontal" value={v} onChange={setV} />
        <VolumeGauge label="Volume couché coupé" orientation="horizontal" value={v} onChange={setV} muted />
      </div>
    </>
  );
}
