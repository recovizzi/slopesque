// « Terminer », step 1 (spec F-130…F-136): how the finished book is shown — its background (Uni, Étoilé, Neige) and
// its settings (the colour of a plain one, the effect's intensity, the stars' or flakes' density), the book closed or
// open at first, the ◀ ▶ buttons, the page number; the page-turn sound and the starting volume, set in the Sons tab,
// recalled here; the link's description. Beside them, the book itself, small and live (BookPreview `inset`).
import {
  backgroundOfKind,
  defaultDescription,
  DESCRIPTION_MAX,
  STAGE_SWATCHES,
  type Background,
  type Presentation as Shown,
} from '@slopesque/book';
import { useState } from 'react';
import {
  Choice,
  cls,
  ColorPicker,
  cssVars,
  Field,
  Popover,
  Pressable,
  Range,
  Segmented,
  Switch,
  TextInput,
} from '../../../design';
import { BookPreview } from '../preview';
import { changeSounds } from '../studio/session/history';
import { setBook } from '../studio/session/structure';
import { useStudio } from '../studio/session/state';
import { useFinish } from './context';

const KINDS: { kind: Background['kind']; name: string }[] = [
  { kind: 'solid', name: 'Uni' },
  { kind: 'starry', name: 'Étoilé' },
  { kind: 'snow', name: 'Neige' },
];

function StageColour({ value, onChange }: { value: string; onChange(c: string): void }) {
  const [picking, setPicking] = useState(false);
  const known = (STAGE_SWATCHES as readonly string[]).includes(value);
  return (
    <div className="mph-swatches" role="group" aria-label="Couleur du fond">
      {STAGE_SWATCHES.map(c => (
        <Pressable
          key={c}
          className={cls('mph-swatch', value === c && 'is-on')}
          style={cssVars({ swatch: c })}
          aria-label={`Couleur ${c}`}
          aria-pressed={value === c}
          onClick={() => onChange(c)}
        />
      ))}
      <Popover
        open={picking}
        onClose={() => setPicking(false)}
        className="mph-colour-pop"
        trigger={
          <Pressable
            className={cls('mph-swatch', 'is-any', !known && 'is-on')}
            aria-label="Autre couleur"
            aria-expanded={picking}
            onClick={() => setPicking(p => !p)}
          />
        }
      >
        <ColorPicker value={value} onChange={c => onChange(c.slice(0, 7))} label="Couleur du fond" />
      </Popover>
    </div>
  );
}

export function Presentation() {
  const finish = useFinish();
  const book = useStudio(s => s.book);
  const p = book.presentation;
  const bg = p.background;
  const edit = (patch: Partial<Shown>) => setBook(finish.live, { presentation: { ...p, ...patch } });
  const setBg = (b: Background) => edit({ background: b });
  return (
    <div className="mph-finish-presentation">
      <div className="mph-finish-preview">
        <BookPreview
          inset
          renders={finish.renders}
          book={book}
          open
          page={p.startClosed ? (book.pages[0]?.id ?? null) : null}
          thumbs={finish.live.thumbs.pictures}
          onClose={() => {}}
        />
      </div>
      <fieldset className="mph-finish-fields" disabled={!finish.writable}>
        <Field label="Fond" as="div">
          <div className="mph-bg-tiles">
            {KINDS.map(k => (
              <Choice
                key={k.kind}
                layout="tile"
                selected={bg.kind === k.kind}
                onClick={() => setBg(backgroundOfKind(k.kind, bg))}
                media={<span className={cls('mph-bg-sample', `is-${k.kind}`)} />}
                title={k.name}
              />
            ))}
          </div>
        </Field>
        {bg.kind === 'solid' ? (
          <Field label="Couleur" as="div">
            <StageColour value={bg.color} onChange={color => setBg({ ...bg, color })} />
          </Field>
        ) : (
          <Field label={bg.kind === 'starry' ? 'Étoiles' : 'Flocons'} as="div">
            <Range
              aria-label={bg.kind === 'starry' ? 'Nombre d’étoiles' : 'Nombre de flocons'}
              min={0}
              max={1}
              step={0.05}
              value={bg.density}
              onChange={density => setBg({ ...bg, density })}
            />
          </Field>
        )}
        <Field label="Intensité" as="div">
          <Segmented
            label="Intensité"
            fill
            value={bg.intensity}
            onChange={intensity => setBg({ ...bg, intensity })}
            options={[
              { value: 'subtle', label: 'Discrète' },
              { value: 'normal', label: 'Normale' },
            ]}
          />
        </Field>
        <Field label="Au départ" as="div">
          <Segmented
            label="Au départ"
            fill
            value={p.startClosed ? 'closed' : 'open'}
            onChange={v => edit({ startClosed: v === 'closed' })}
            options={[
              { value: 'closed', label: 'Livre fermé' },
              { value: 'open', label: 'Livre ouvert' },
            ]}
          />
        </Field>
        <Switch checked={p.showNavButtons} onChange={on => edit({ showNavButtons: on })} label="Boutons ◀ ▶" />
        <Switch checked={p.showPageIndicator} onChange={on => edit({ showPageIndicator: on })} label="Numéro de page" />
        <Switch
          checked={book.sound.pageTurnSound}
          onChange={on => changeSounds(finish.live, { ...book.sound, pageTurnSound: on })}
          label="Bruit de page"
        />
        <p className="mph-out-small">
          Volume au départ : {Math.round(book.sound.defaultVolume * 100)} % (onglet Sons). Le son ne part qu’au premier
          geste du lecteur.
        </p>
        <Field
          label="Description du lien"
          help="Ce que montrent un message ou un réseau qui affiche le lien, avec la couverture."
        >
          <TextInput
            value={p.description}
            maxLength={DESCRIPTION_MAX}
            placeholder={defaultDescription(book.language, book.author)}
            onChange={e => edit({ description: e.target.value })}
          />
        </Field>
      </fieldset>
    </div>
  );
}
