// « Télécharger le livre (HTML) » (spec F-140…F-144, T-173): the pages' definition (Standard 2048 px, HD 3072 px: the
// book's own setting), the single file's estimated weight — past 30 MB the warning and « Passer en Standard » —, then
// `<slug>.html`; or the site archive (`<slug>-site.zip`) to host it oneself — it reads its pages by `fetch`, so it
// opens only once hosted, never from the file itself: said under the choice.
import { HEAVY_FILE_BYTES, type Presentation } from '@slopesque/book';
import { useState } from 'react';
import { Button, Field, Note, Segmented } from '../../../design';
import { formatBytes } from '../../../lib/bytes';
import { setBook } from '../studio/session/structure';
import { useStudio } from '../studio/session/state';
import { makeHtml } from '../export';
import { useFinish } from './context';
import { useMaking } from './making';
import { MakingLine } from './MakingLine';
import type { Weigh } from './weights';

type Quality = Presentation['textureQuality'];

/** « 42 Mo : lourd à envoyer par courriel ou par message. ». */
export const heavyWords = (bytes: number) => `${formatBytes(bytes)} : lourd à envoyer par courriel ou par message.`;

export const SITE_NOTE =
  'Le même livre en dossier, à héberger sur ton propre site : il ne s’ouvre qu’une fois en ligne, pas d’un double clic.';

export function HtmlOutput({ weigh }: { weigh: Weigh }) {
  const finish = useFinish();
  const book = useStudio(s => s.book);
  const quality = book.presentation.textureQuality;
  const [site, setSite] = useState(false);
  const { state, make, cancel } = useMaking();
  const setQuality = (q: Quality) =>
    setBook(finish.live, { presentation: { ...book.presentation, textureQuality: q } });
  const bytes = weigh(quality).html;
  const name = `${book.slug}${site ? '-site.zip' : '.html'}`;
  const busy = state.kind === 'running';
  return (
    <div className="mph-out-body">
      <Field label="Définition des pages" as="div">
        <Segmented
          label="Définition des pages"
          fill
          value={quality}
          onChange={setQuality}
          options={[
            { value: 'standard', label: 'Standard · 2048 px' },
            { value: 'hd', label: 'HD · 3072 px' },
          ]}
        />
      </Field>
      {bytes > HEAVY_FILE_BYTES ? (
        <Note tone="pending" as="div">
          {heavyWords(bytes)}
          {quality === 'hd' && (
            <Button size="sm" variant="ghost" onClick={() => setQuality('standard')}>
              Passer en Standard ({formatBytes(weigh('standard').html)})
            </Button>
          )}
        </Note>
      ) : (
        <p className="mph-out-small">{formatBytes(bytes)} · s’ouvre d’un double clic, sans connexion.</p>
      )}
      <Field label="Fichier" as="div">
        <Segmented
          label="Fichier"
          fill
          value={site ? 'site' : 'html'}
          onChange={v => setSite(v === 'site')}
          options={[
            { value: 'html', label: 'Un seul fichier' },
            { value: 'site', label: 'Archive site web' },
          ]}
        />
      </Field>
      {site && <p className="mph-out-small">{SITE_NOTE}</p>}
      <MakingLine state={state} onCancel={cancel} />
      <div className="mph-out-actions">
        <Button
          icon="download"
          disabled={busy}
          onClick={() =>
            make({
              label: 'Préparation des pages',
              version: site ? 'Archive site' : 'HTML',
              make: ctx => makeHtml(ctx, { site, quality }),
            })
          }
        >
          Télécharger {name}
        </Button>
      </div>
    </div>
  );
}
