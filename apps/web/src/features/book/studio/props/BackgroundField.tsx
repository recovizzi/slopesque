// A page's background (openspec add-book-app, book-app « Fond de page »; spec F-056, F-058): its colour among the
// book's swatches or any colour (the library's ColorPicker in a popover), a picture as a layer pinned at the bottom
// that covers the page (« Image de fond »), and the background given to the other page of the spread (« À la
// planche ») or to every page of the book (« À tout le livre »).
import { BACKGROUND_SWATCHES } from '@slopesque/book';
import { useRef, useState } from 'react';
import { Button, ColorPicker, cssVars, FileInput, Field, Popover, Pressable, cls } from '../../../../design';

export interface BackgroundFieldProps {
  /** The page's colour (`#rrggbbaa`; null: none). */
  colour: string | null;
  /** `picking`: a change of the colour picker (its changes, one step). */
  onColour(colour: string, picking?: boolean): void;
  onImage(file: File): void;
  onApply(to: 'spread' | 'book'): void;
  /** A cover: no spread, its board is its own size. */
  cover: boolean;
}

export function BackgroundField({ colour, onColour, onImage, onApply, cover }: BackgroundFieldProps) {
  const file = useRef<HTMLInputElement>(null);
  const [picking, setPicking] = useState(false);
  const known = colour !== null && (BACKGROUND_SWATCHES as readonly string[]).includes(colour);
  return (
    <Field as="div" label="Fond">
      <div className="mph-swatches" role="group" aria-label="Couleur du fond">
        {BACKGROUND_SWATCHES.map(c => (
          <Pressable
            key={c}
            className={cls('mph-swatch', colour === c && 'is-on')}
            style={cssVars({ swatch: c })}
            aria-label={`Couleur ${c.slice(0, 7)}`}
            aria-pressed={colour === c}
            onClick={() => onColour(c)}
          />
        ))}
        <Popover
          open={picking}
          onClose={() => setPicking(false)}
          className="mph-colour-pop"
          trigger={
            <Pressable
              className={cls('mph-swatch', 'is-any', colour !== null && !known && 'is-on')}
              aria-label="Autre couleur"
              aria-expanded={picking}
              onClick={() => setPicking(p => !p)}
            />
          }
        >
          <ColorPicker
            value={colour ?? BACKGROUND_SWATCHES[0]}
            onChange={c => onColour(c, true)}
            label="Couleur du fond"
          />
        </Popover>
      </div>
      <div className="mph-background-actions">
        <Button size="sm" variant="ghost" icon="image" onClick={() => file.current?.click()}>
          Image de fond
        </Button>
        {!cover && (
          <Button size="sm" variant="ghost" icon="spreads" onClick={() => onApply('spread')}>
            À la planche
          </Button>
        )}
        <Button size="sm" variant="ghost" icon="book" onClick={() => onApply('book')}>
          À tout le livre
        </Button>
      </div>
      <FileInput ref={file} accept="image/*" onFiles={([f]) => f && onImage(f)} />
    </Field>
  );
}
