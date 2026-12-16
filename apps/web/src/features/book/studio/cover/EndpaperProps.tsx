// The « Gardes » encart of the cover's properties (openspec add-book-app, « Couvertures, tranche et gardes »; spec
// F-062): « Auto » (the cover's background, lightened), « Couleur » (a colour chosen, from the auto one) or « Image »
// (a picture of the book: choosing « Image » opens the file chooser; the endpapers become the picture once it is kept).
// A book not bound calls them what they are, the inside of its soft cover (F-062b): the same setting.
import { endpaperLook, isSoft, type Book, type Endpapers } from '@slopesque/book';
import { useRef, useState } from 'react';
import { Button, ColorPicker, DrawerHeading, FileInput, Note, Segmented, Thumb, cssVars } from '../../../../design';

export interface EndpaperPropsProps {
  book: Book;
  coverBackground: string | null;
  onChange: (endpapers: Endpapers) => void;
  /** The picture kept among the book's assets: its id, or null (the failure already said). */
  putImage: (file: File) => Promise<string | null>;
  assetUrl: (id: string) => string | null;
}

/** The encart's words: a hard cover's endpapers, a soft cover's inside. */
export const ENDPAPER_WORDS = {
  hard: { name: 'Gardes', colour: 'Couleur des gardes', image: 'Image des gardes' },
  soft: {
    name: 'Intérieur de la couverture',
    colour: 'Couleur de l’intérieur de la couverture',
    image: 'Image de l’intérieur de la couverture',
  },
} as const;

export function EndpaperProps({ book, coverBackground, onChange, putImage, assetUrl }: EndpaperPropsProps) {
  const look = endpaperLook(book, coverBackground);
  const words = ENDPAPER_WORDS[isSoft(book) ? 'soft' : 'hard'];
  const [choosing, setChoosing] = useState(false);
  const [busy, setBusy] = useState(false);
  const picker = useRef<HTMLInputElement>(null);
  const e = book.endpapers;
  const url = e.mode === 'image' ? assetUrl(e.assetId) : null;
  const take = (file: File) => {
    setBusy(true);
    void putImage(file)
      .then(id => {
        if (id) onChange({ mode: 'image', assetId: id });
      })
      .finally(() => {
        setBusy(false);
        setChoosing(false);
      });
  };
  const choose = () => picker.current?.click();
  return (
    <>
      <DrawerHeading>{words.name}</DrawerHeading>
      <Segmented
        label={words.name}
        fill
        value={choosing ? 'image' : e.mode}
        onChange={mode => {
          setChoosing(mode === 'image' && e.mode !== 'image');
          if (mode === 'auto') onChange({ mode });
          else if (mode === 'color') onChange({ mode, color: look.color });
          else if (e.mode !== 'image') choose();
        }}
        options={[
          { value: 'auto', label: 'Auto' },
          { value: 'color', label: 'Couleur' },
          { value: 'image', label: 'Image' },
        ]}
      />
      <FileInput ref={picker} accept="image/*" onFiles={([f]) => f && take(f)} />
      {choosing || e.mode === 'image' ? (
        <div className="mph-endpaper-image">
          {url && <Thumb src={url} size="lg" alt={words.image} />}
          <Button variant="ghost" size="sm" icon="image" busy={busy} busyText="Enregistrement…" onClick={choose}>
            {e.mode === 'image' ? 'Changer d’image…' : 'Choisir une image…'}
          </Button>
        </div>
      ) : e.mode === 'color' ? (
        <ColorPicker
          label={words.colour}
          value={look.color}
          onChange={c => onChange({ mode: 'color', color: c.slice(0, 7) })}
        />
      ) : (
        <Note>
          <span className="mph-endpaper-swatch" style={cssVars({ 'mph-endpaper': look.color })} aria-hidden="true" />{' '}
          Auto : le fond de la couverture, éclairci.
        </Note>
      )}
    </>
  );
}
