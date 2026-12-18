// The « Tranche » encart of the cover's properties (openspec add-book-app, « Couvertures, tranche et gardes »; spec
// F-063, F-064, F-068, F-069b): « Titre et auteur » or « À moi » — then its text and its colour (the cover's
// background until one is chosen) —, the spine as it will look (its colour, its text in the book's font, as thick as
// it will be: its width in real millimetres on the screen), « 7 mm pour 12 pages · couleur du fond », and the alert of
// a hard cover's spine too thin for its title. A perfect bound book's is « Dos »: under 5 mm it stays plain, and a note says why.
import { isSoft, spineAlert, spineLayout, type Book, type Spine } from '@slopesque/book';
import { useEffect } from 'react';
import { Button, ColorPicker, DrawerHeading, Field, Note, Segmented, TextInput, cssVars } from '../../../../design';
import { loadFonts } from '../../../draw/editor/fonts';
import { familyOf } from '../../../richtext';

/** A spine's own text at most (packages/book SpineSchema). */
export const SPINE_TEXT_MAX = 120;

export interface SpinePropsProps {
  book: Book;
  coverBackground: string | null;
  onChange: (spine: Spine) => void;
}

export function SpineProps({ book, coverBackground, onChange }: SpinePropsProps) {
  const s = spineLayout(book, coverBackground);
  const spine = book.spine;
  const alert = spineAlert(s);
  const font = book.defaults.fontFamily;
  const key = font.kind === 'builtin' ? font.key : null;
  useEffect(() => {
    if (key) void loadFonts([key]);
  }, [key]);
  const name = isSoft(book) ? 'Dos' : 'Tranche';
  return (
    <>
      <DrawerHeading>{name}</DrawerHeading>
      <Segmented
        label={name}
        fill
        value={spine.mode}
        onChange={mode =>
          onChange(mode === 'auto' ? { mode } : { mode, text: s.wanted.slice(0, SPINE_TEXT_MAX), color: null })
        }
        options={[
          { value: 'auto', label: 'Titre et auteur' },
          { value: 'custom', label: 'À moi' },
        ]}
      />
      {spine.mode === 'custom' && (
        <>
          <Field label={`Texte ${isSoft(book) ? 'du dos' : 'de la tranche'}`}>
            <TextInput
              value={spine.text}
              maxLength={SPINE_TEXT_MAX}
              onChange={e => onChange({ ...spine, text: e.target.value })}
            />
          </Field>
          <ColorPicker
            label={`Couleur ${isSoft(book) ? 'du dos' : 'de la tranche'}`}
            value={s.color}
            onChange={c => onChange({ ...spine, color: c.slice(0, 7) })}
          />
          {spine.color !== null && (
            <Button variant="ghost" size="xs" onClick={() => onChange({ ...spine, color: null })}>
              Reprendre la couleur du fond
            </Button>
          )}
        </>
      )}
      <div
        className="mph-spine"
        style={cssVars({
          'mph-spine-bg': s.color,
          'mph-spine-ink': s.ink,
          'mph-spine-w': `${s.widthMm}mm`,
          'mph-spine-font': familyOf(font),
        })}
      >
        <span className="mph-spine-strip">{s.text}</span>
        <Note>
          {s.label} · {s.colorFrom === 'cover' ? 'couleur du fond' : 'couleur choisie'}
        </Note>
      </div>
      {alert && <Note tone={s.plain ? 'note' : 'danger'}>{alert}</Note>}
    </>
  );
}
