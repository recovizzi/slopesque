// ?kit: RichText — what a player wrote: no HTML, a link, the room's emoji, a shortcode.
import { RichText } from '../../../design';

export const title = 'RichText';
export const order = 80;

// a custom emoji's picture (a URL, shown by <img>: it cannot read a token): a glyph, with no colour of its own
const DOT = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><text y="8.6" font-size="9">🧩</text></svg>';
const CUSTOM = [{ name: 'kit', url: `data:image/svg+xml,${encodeURIComponent(DOT)}` }];
const codes = (c: string) => (c === 'rire' ? '😂' : undefined);

export default function RichTextDemo() {
  return (
    <p className="msg">
      <RichText text="<b>pas du HTML</b> fr.wikipedia.org/wiki/Tarot :kit: :rire:" custom={CUSTOM} codes={codes} />
    </p>
  );
}
