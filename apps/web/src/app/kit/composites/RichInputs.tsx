// ?kit: RichInput — a one-line field whose pieces of text are shown as pictures (the chat's field: the room's
// `:name:`): empty with its placeholder, with two pictures (its value under it, the text they stand for), disabled.
import { useMemo, useState } from 'react';
import { RichInput } from '../../../design';

export const title = 'RichInput';
export const order = 11;

const svg = (glyph: string) =>
  `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><text y="8.6" font-size="9">${glyph}</text></svg>`)}`;
const PICTURES: Record<string, string> = { ':kit:': svg('🧩'), ':ouf:': svg('😮') };

/** Each `:name:` of PICTURES in `text`. */
function picturesOf(text: string) {
  return [...text.matchAll(/:[a-z]+:/g)].flatMap(m =>
    PICTURES[m[0]] ? [{ at: m.index, len: m[0].length, src: PICTURES[m[0]] }] : [],
  );
}

export default function RichInputs() {
  const [empty, setEmpty] = useState(''),
    [text, setText] = useState('trop bien :kit: et :ouf: :inconnu:');
  const pictures = useMemo(() => picturesOf, []);
  return (
    <div className="kit-col">
      <RichInput
        aria-label="Message vide"
        placeholder="Écrire un message… (/ pour les commandes)"
        value={empty}
        onChange={setEmpty}
      />
      <RichInput aria-label="Message" value={text} onChange={setText} pictures={pictures} maxLength={500} />
      <small>Valeur : {text}</small>
      <RichInput
        aria-label="Message désactivé"
        value="hors ligne :kit:"
        onChange={() => {}}
        pictures={pictures}
        disabled
      />
    </div>
  );
}
