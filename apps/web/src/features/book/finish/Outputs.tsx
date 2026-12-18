// « Terminer », step 2 (spec F-137): the five outputs — Publier en ligne, Télécharger le livre (HTML), Livre numérique
// (EPUB), PDF, Projet à partager (.mph) —, each a row with its icon, its name, a line of help and its estimated weight;
// the chosen one opens under the list. Narrow (the window over the whole pane), the open output takes the list's place,
// « ‹ Toutes les sorties » to come back. The publication greyed when it cannot be (its reason under it, rule 5): the
// downloads stay. An output once opened stays mounted, hidden while another is shown (and the whole step while the
// presentation is: Finish.tsx): a file being made or a publication going on goes on, its choices kept; the window
// closed stops them.
import { useEffect, useState, type ReactNode } from 'react';
import { Button, Choice, cls, Icon, Note, useMedia, type IconName } from '../../../design';
import { formatBytes } from '../../../lib/bytes';
import { PublishOutput, usePublishHelp, usePublishReason } from '../publish';
import { useStudio } from '../studio/session/state';
import { useFinish } from './context';
import { EpubOutput } from './EpubOutput';
import { HtmlOutput } from './HtmlOutput';
import { MphOutput } from './MphOutput';
import { PdfOutput } from './PdfOutput';
import { useWeigh, type Weigh } from './weights';

export type OutputId = 'publish' | 'html' | 'epub' | 'pdf' | 'mph';

interface OutputDef {
  id: OutputId;
  name: string;
  help: string;
  icon: IconName;
  body(o: OutputData): ReactNode;
}

/** What the outputs show of the book, read once for the whole step. */
interface OutputData {
  weigh: Weigh;
  /** What the project weighs on the device (the `.mph`); null until read. */
  projectBytes: number | null;
}

export const OUTPUTS: readonly OutputDef[] = [
  {
    id: 'publish',
    name: 'Publier en ligne',
    help: 'Un lien à partager, en ligne pour un temps.',
    icon: 'globe',
    body: ({ weigh }) => <PublishOutput weigh={weigh} />,
  },
  {
    id: 'html',
    name: 'Télécharger le livre (HTML)',
    help: 'Un seul fichier qui s’ouvre partout, hors ligne.',
    icon: 'book',
    body: ({ weigh }) => <HtmlOutput weigh={weigh} />,
  },
  {
    id: 'epub',
    name: 'Livre numérique (EPUB)',
    help: 'Pour Apple Books, Kobo, Google Play Livres.',
    icon: 'file',
    body: ({ weigh }) => <EpubOutput weigh={weigh} />,
  },
  {
    id: 'pdf',
    name: 'PDF',
    help: 'À lire (écran) ou à faire imprimer (imprimeur).',
    icon: 'printer',
    body: ({ weigh }) => <PdfOutput weigh={weigh} />,
  },
  {
    id: 'mph',
    name: 'Projet à partager (.mph)',
    help: 'Le projet modifiable, pour Ma Petite Histoire.',
    icon: 'download',
    body: ({ projectBytes }) => <MphOutput bytes={projectBytes} />,
  },
];

/** The window takes the whole pane under this width (Modal): the open output replaces the list. */
export const NARROW = '(max-width: 600px)';

/** What the project weighs on the device (the `.mph`), read once. */
function useProjectBytes(): number | null {
  const { store } = useFinish();
  const id = useStudio(s => s.book.id);
  const [bytes, setBytes] = useState<number | null>(null);
  useEffect(() => {
    let live = true;
    void store.bytes(id).then(
      b => live && setBytes(b),
      () => {},
    );
    return () => {
      live = false;
    };
  }, [store, id]);
  return bytes;
}

export interface OutputsProps {
  open: OutputId | null;
  onOpen(id: OutputId | null): void;
  /** The presentation shown instead: kept mounted, hidden. */
  hidden?: boolean;
}

export function Outputs({ open, onOpen, hidden = false }: OutputsProps) {
  const weigh = useWeigh();
  const [opened, setOpened] = useState<readonly OutputId[]>(open ? [open] : []);
  if (open && !opened.includes(open)) setOpened([...opened, open]);
  const narrow = useMedia(NARROW);
  const unpublishable = usePublishReason();
  const publishHelp = usePublishHelp();
  const project = useProjectBytes();
  const w = weigh();
  const sizes: Record<OutputId, number | null> = {
    publish: w.publish,
    html: w.html,
    epub: w.epub,
    pdf: w.pdfScreen,
    mph: project,
  };
  const chosen = OUTPUTS.find(o => o.id === open) ?? null;
  const rows = narrow && chosen ? [chosen] : OUTPUTS;
  return (
    <div className={cls('mph-outputs', chosen && 'has-open')} hidden={hidden}>
      {narrow && chosen && (
        <Button variant="ghost" size="sm" icon="chevronLeft" className="mph-outputs-back" onClick={() => onOpen(null)}>
          Toutes les sorties
        </Button>
      )}
      <div className="mph-output-list">
        {rows.map(o => {
          const off = o.id === 'publish' ? unpublishable : null;
          const size = sizes[o.id];
          return (
            <Choice
              key={o.id}
              layout="row"
              className={cls('mph-output', `is-${o.id}`)}
              selected={open === o.id}
              disabled={off !== null}
              onClick={() => onOpen(open === o.id && !narrow ? null : o.id)}
              media={
                <span className="mph-output-icon">
                  <Icon name={o.icon} size={20} />
                </span>
              }
              title={o.name}
              help={off ?? (o.id === 'publish' ? publishHelp : o.help)}
            >
              {size !== null && <span className="mph-output-size">{formatBytes(size)}</span>}
            </Choice>
          );
        })}
      </div>
      {OUTPUTS.filter(o => opened.includes(o.id)).map(o => (
        <section key={o.id} className="mph-output-open" aria-label={o.name} hidden={o !== chosen}>
          {o.body({ weigh, projectBytes: project })}
        </section>
      ))}
      {!chosen && (
        <Note size="sm" className="mph-outputs-note">
          Chaque sortie garde une version du livre (« Publié le 14 déc. », « EPUB du 14 déc. »).
        </Note>
      )}
    </div>
  );
}
