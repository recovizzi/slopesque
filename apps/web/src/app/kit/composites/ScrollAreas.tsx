// ?kit: ScrollArea — the scrolling of every zone of the app: a column, a row and a list (`as="ul"`) that scroll under
// a thin bar of their own (the native one hidden; a thumb over the edge, only when the content overflows). With a
// mouse, the thumb grows near the edge (nothing moves) and is dragged; a press beside it turns a page.
import { ScrollArea } from '../../../design';
import { KitItem } from '../parts';

export const title = 'ScrollArea';
export const order = 94;

const LINES = Array.from({ length: 14 }, (_, i) => `Choix ${i + 1}`);

export default function ScrollAreas() {
  return (
    <div className="kit-row">
      <KitItem label="vertical">
        <ScrollArea
          className="kit-scroll-v"
          viewClassName="kit-scroll-lines"
          tabIndex={0}
          aria-label="Une liste qui défile"
        >
          {LINES.map(l => (
            <p key={l}>{l}</p>
          ))}
        </ScrollArea>
      </KitItem>
      <KitItem label="liste (as=ul)">
        <ScrollArea as="ul" className="kit-scroll-v" viewClassName="kit-scroll-list" aria-label="Une liste de lignes">
          {LINES.map(l => (
            <li key={l}>{l}</li>
          ))}
        </ScrollArea>
      </KitItem>
      <KitItem label="horizontal">
        <ScrollArea
          orientation="horizontal"
          className="kit-scroll-h"
          viewClassName="kit-scroll-chips"
          tabIndex={0}
          aria-label="Une rangée qui défile"
        >
          {LINES.map(l => (
            <span key={l}>{l}</span>
          ))}
        </ScrollArea>
      </KitItem>
    </div>
  );
}
