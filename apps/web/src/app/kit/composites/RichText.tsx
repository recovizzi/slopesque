// ?kit: RichText — what a player wrote: no HTML, a link, the room's emoji, a shortcode; mentions (a player, me, a player
// gone, « @everyone » that includes me, « @activity » that doesn't), and the same mentions in a quote (plain: the
// current name, no colour).
import { CustomEmoji, RichText } from '../../../design';

export const title = 'RichText';
export const order = 80;

// a custom emoji's picture (a URL, shown by <img>: it cannot read a token): a glyph, with no colour of its own
const DOT = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><text y="8.6" font-size="9">🧩</text></svg>';
const CUSTOM = [{ name: 'kit', url: `data:image/svg+xml,${encodeURIComponent(DOT)}` }];
const codes = (c: string) => (c === 'rire' ? '😂' : undefined);
// « @Hugo » renamed Hugues since (his current name shown), « @Léa » is me, « @Zoé » left the room (her account deleted)
const MENTIONS = '@Hugo, @Léa et @Zoé : on joue ?';
const MARKS = [
  { at: 0, len: 5, name: 'Hugues', hue: 30 },
  { at: 7, len: 4, name: 'Léa', hue: 222, me: true },
  { at: 15, len: 4, name: 'Zoé', hue: null },
];
const GROUPS = '@everyone ce soir, @activity à vous';
const GROUP_MARKS = [
  { at: 0, len: 9, name: 'everyone', hue: null, me: true, special: true },
  { at: 19, len: 9, name: 'activity', hue: null, special: true },
];

export default function RichTextDemo() {
  return (
    <>
      <p className="msg">
        <RichText text="<b>pas du HTML</b> fr.wikipedia.org/wiki/Tarot :kit: :rire:" custom={CUSTOM} codes={codes} />
      </p>
      <p className="msg">
        <RichText text={MENTIONS} mentions={MARKS} />
      </p>
      <p className="msg">
        <RichText text={GROUPS} mentions={GROUP_MARKS} />
      </p>
      <p className="msg">
        <RichText text={MENTIONS} mentions={MARKS} plainMentions />
      </p>
      <p className="msg">
        Un emoji de la pièce, sans nom : <CustomEmoji url={CUSTOM[0]!.url} />
      </p>
    </>
  );
}
