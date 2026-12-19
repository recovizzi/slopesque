// A page's background (openspec add-book-app, book-app « Fond de page »; spec F-056, F-058): its colour among the
// book's swatches or any colour (the library's Swatches, its ColorPicker in a popover), a picture as a layer pinned at the bottom
// that covers the page (« Image de fond »), and the background given to the other page of the spread (« À la
// planche ») or to every page of the book (« À tout le livre »).
import { BACKGROUND_SWATCHES } from '@slopesque/book';
import { useRef } from 'react';
import { Button, FileInput, Field, Swatches } from '../../../../design';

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
  return (
    <Field as="div" label="Fond">
      <Swatches
        label="Couleur du fond"
        swatches={BACKGROUND_SWATCHES}
        value={colour}
        onChange={onColour}
        any
        swatchLabel={c => `Couleur ${c.slice(0, 7)}`}
      />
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
