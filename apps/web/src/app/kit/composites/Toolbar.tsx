// ?kit: Toolbar, plain and on the glass surface (over a dark sample): ← → go from one button to the next.
import { IconButton, Toolbar } from '../../../design';
import { KitItem } from '../parts';

export const title = 'Toolbar';
export const order = 93;

const Zoom = ({ tone }: { tone?: 'glass' }) => (
  <Toolbar label="Zoom" tone={tone}>
    <IconButton icon="zoomOut" label="Dézoomer" tip />
    <IconButton icon="zoomIn" label="Zoomer" tip />
    <IconButton icon="fit" label="Recentrer" tip />
  </Toolbar>
);

export default function Toolbars() {
  return (
    <div className="kit-row">
      <KitItem label="plain">
        <Zoom />
      </KitItem>
      <div className="kit-dark">
        <KitItem label="glass">
          <Zoom tone="glass" />
        </KitItem>
      </div>
    </div>
  );
}
