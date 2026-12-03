// ?kit: ImageGrid — the room's stickers to pick one from (a Poll's choice; an animated one with its « GIF » badge), with
// a ✕ to remove one (shown on hover or focus), and the emoji of the Stickers et emoji app: a caption under each
// picture, larger tiles (--grid-min) with smaller pictures (--grid-pic).
import { ImageGrid } from '../../../design';
import { KitItem } from '../parts';

export const title = 'ImageGrid (grille d’images)';
export const order = 75;

const pic = (fill: string, shape: string) =>
  `data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='64' height='64'><rect width='64' height='64' rx='14' fill='${fill}'/>${shape}</svg>`;
const STICKERS = [
  { id: 'a', src: pic('%238b8bf0', "<circle cx='32' cy='32' r='16' fill='%23fff'/>"), w: 64, h: 64 },
  { id: 'b', src: pic('%23f0a08b', "<rect x='18' y='18' width='28' height='28' fill='%23fff'/>"), w: 64, h: 64 },
  { id: 'c', src: pic('%238bd0a0', "<path d='M32 14 50 48H14Z' fill='%23fff'/>"), w: 64, h: 64 },
  { id: 'd', src: pic('%23e0c060', "<circle cx='32' cy='32' r='10' fill='%23fff'/>"), w: 64, h: 64, animated: true },
];
const NAMES: Record<string, string> = { a: 'bisou', b: 'gg', c: 'chef', d: 'kekw' };
const none = () => undefined;

export default function ImageGrids() {
  return (
    <div className="kit-row">
      <KitItem label="onPick">
        <ImageGrid className="kit-grid" items={STICKERS} alt="Sticker" title="Mettre ce sticker" onPick={none} />
      </KitItem>
      <KitItem label="onRemove (au survol)">
        <ImageGrid
          className="kit-grid"
          items={STICKERS}
          alt="Sticker"
          title="Choisir"
          onPick={none}
          onRemove={none}
          removeTitle="Retirer des stickers du salon"
        />
      </KitItem>
      <KitItem label="caption, --grid-min, --grid-pic">
        <ImageGrid
          className="kit-grid kit-emoji-grid"
          items={STICKERS}
          alt={s => `:${NAMES[s.id]}:`}
          title={s => `:${NAMES[s.id]}:`}
          caption={s => NAMES[s.id]}
          onPick={none}
        />
      </KitItem>
    </div>
  );
}
