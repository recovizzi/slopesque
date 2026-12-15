// « PDF » (spec F-190…F-194): Écran — a page a page or in spreads, about 200 dpi, to read or share — or Imprimeur —
// the print report first, the interior pages and the cover apart (PdfPrint.tsx) —; the line that unfolds on what a
// PDF of pictures is (RGB colours the printer converts, the text an image), the file's progress with « Annuler »
// (nothing saved), the version kept after it (« PDF imprimeur du 14 déc. »).
import { useState } from 'react';
import { Button, Checkbox, Segmented } from '../../../design';
import { formatBytes } from '../../../lib/bytes';
import { makeScreenPdf } from '../export';
import { useMaking } from './making';
import { MakingLine } from './MakingLine';
import { PdfPrint } from './PdfPrint';
import type { Weigh } from './weights';

type PdfKind = 'screen' | 'print';

export const PDF_WARNINGS = {
  summary: 'Couleurs RVB, texte en image',
  colours:
    'Le PDF est en couleurs RVB (sRGB) : l’imprimeur les convertit en CMJN, et les couleurs très vives (bleus, verts fluo) peuvent ternir.',
  text: 'Le texte y est une image, à 300 dpi pour l’imprimeur : net à l’impression, mais ni sélectionnable ni vectoriel.',
} as const;

export function PdfOutput({ weigh }: { weigh: Weigh }) {
  const [kind, setKind] = useState<PdfKind>('screen');
  const [spreads, setSpreads] = useState(false);
  const { state, make, cancel } = useMaking();
  const busy = state.kind === 'running';
  return (
    <div className="mph-out-body">
      <Segmented
        label="PDF"
        fill
        value={kind}
        onChange={setKind}
        options={[
          { value: 'screen', label: 'Écran' },
          { value: 'print', label: 'Imprimeur' },
        ]}
      />
      {kind === 'screen' ? (
        <>
          <p className="mph-out-small">
            Une page par page du livre, couvertures comprises, légère : à lire ou partager.
          </p>
          <Checkbox checked={spreads} onChange={setSpreads} label="En planches (deux pages côte à côte)" />
        </>
      ) : (
        <PdfPrint weigh={weigh} busy={busy} make={make} />
      )}
      <details className="mph-pdf-warnings">
        <summary className="mph-pdf-warnings-summary">{PDF_WARNINGS.summary}</summary>
        <p className="mph-out-small">{PDF_WARNINGS.colours}</p>
        <p className="mph-out-small">{PDF_WARNINGS.text}</p>
      </details>
      <MakingLine state={state} onCancel={cancel} />
      {kind === 'screen' && (
        <div className="mph-out-actions">
          <Button
            icon="download"
            disabled={busy}
            onClick={() =>
              make({
                label: 'Préparation des pages',
                version: 'PDF écran',
                make: ctx => makeScreenPdf(ctx, { spreads }),
              })
            }
          >
            Télécharger le PDF écran ({formatBytes(weigh().pdfScreen)})
          </Button>
        </div>
      )}
    </div>
  );
}
