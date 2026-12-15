// « Livre numérique (EPUB) » (spec F-180…F-185, T-252, T-254): the fixed layout, the reading apps that show it, the
// sounds it carries, Kindle's note (and its way, by the screen PDF and Kindle Create), the pictures' definition (1600
// or 2048 px), then `<slug>.epub`.
import type { EpubSide } from '@slopesque/book';
import { useState } from 'react';
import { Button, Field, Note, Segmented } from '../../../design';
import { formatBytes } from '../../../lib/bytes';
import { EPUB_WORDS, makeEpubFile } from '../export';
import { useStudio } from '../studio/session/state';
import { useMaking } from './making';
import { MakingLine } from './MakingLine';
import type { Weigh } from './weights';

export function EpubOutput({ weigh }: { weigh: Weigh }) {
  const book = useStudio(s => s.book);
  const [side, setSide] = useState<EpubSide>(1600);
  const { state, make, cancel } = useMaking();
  const sounds = book.sound.cues.some(c => c.ambianceSoundId || c.effectSoundId);
  const bytes = weigh().epub * (side === 2048 ? (2048 / 1600) ** 2 : 1);
  return (
    <div className="mph-out-body">
      <p className="mph-out-small">
        Mise en page fixe : chaque page garde sa composition. Le texte reste là pour la lecture vocale.{' '}
        {EPUB_WORDS.readers}
      </p>
      {sounds && (
        <Note size="sm" as="div">
          Sons inclus : un petit bouton sur leurs pages, joué par Apple Books, pas par les liseuses à encre.
        </Note>
      )}
      <Note tone="pending" size="sm" as="div">
        {EPUB_WORDS.kindle} <span className="mph-out-help">{EPUB_WORDS.kindleHelp}</span>
      </Note>
      <Field label="Définition des pages" as="div">
        <Segmented
          label="Définition des pages"
          fill
          value={String(side)}
          onChange={v => setSide(v === '2048' ? 2048 : 1600)}
          options={[
            { value: '1600', label: 'Liseuse · 1600 px' },
            { value: '2048', label: 'Tablette · 2048 px' },
          ]}
        />
      </Field>
      <MakingLine state={state} onCancel={cancel} />
      <div className="mph-out-actions">
        <Button
          icon="download"
          disabled={state.kind === 'running'}
          onClick={() =>
            make({ label: 'Préparation des pages', version: 'EPUB', make: ctx => makeEpubFile(ctx, side) })
          }
        >
          Télécharger l’EPUB ({formatBytes(bytes)})
        </Button>
      </div>
    </div>
  );
}
