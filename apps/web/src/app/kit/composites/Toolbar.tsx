// ?kit: Toolbar, plain and on the glass surface (over a dark sample): ← → (↑ ↓ when vertical) go from one button to the next.
import { IconButton, Toolbar } from '../../../design';
import { KitItem } from '../parts';

export const title = 'Toolbar';
export const order = 93;

const Zoom = ({ tone, orientation }: { tone?: 'glass'; orientation?: 'vertical' }) => (
  <Toolbar label="Zoom" tone={tone} orientation={orientation}>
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
      <KitItem label="vertical">
        <Zoom orientation="vertical" />
      </KitItem>
      <div className="kit-dark">
        <KitItem label="glass">
          <Zoom tone="glass" />
        </KitItem>
      </div>
    </div>
  );
}
