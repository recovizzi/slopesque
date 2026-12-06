// The document's reader (openspec: add-richtext-app, « Lire un document en entier », « Aperçu »; add-proposals-app,
// design decision 2), mounted once by the shell: a document of a source (store.ts: each source renders its own reader
// in a ReaderFrame; this host names none), or « Aperçu »: an editor's draft as the room will read it — its badge, the
// editor's note (« Tel que le salon le lira · rien n’est encore envoyé »), « Continuer à écrire » and the host's action,
// greyed with its reason.
import { docSummary } from '@slopesque/shared';
import { Fragment } from 'react';
import { useStore } from '../../../app/store';
import { Badge, Button } from '../../../design';
import type { Draft } from '../model';
import { ReaderFrame } from './ReaderFrame';
import { leaveReader, renderRead, useDocReader, type PreviewAction } from './store';

export function DocReaderHost() {
  const target = useDocReader(s => s.target),
    leaving = useDocReader(s => s.leaving);
  if (!target) return null;
  return target.kind === 'read' ? (
    // a new document read afresh (its own state: an emoji picker open…)
    <Fragment key={`${target.source}:${JSON.stringify(target.key)}`}>{renderRead(target, leaving)}</Fragment>
  ) : (
    <PreviewDoc draft={target.draft} action={target.action} note={target.note} leaving={leaving} />
  );
}

interface PreviewProps {
  draft: Draft;
  action: PreviewAction;
  note: string;
  leaving: boolean;
}

function PreviewDoc({ draft, action, note, leaving }: PreviewProps) {
  const me = useStore(s => s.account?.id ?? null);
  return (
    <ReaderFrame
      label="Aperçu du document"
      leaving={leaving}
      doc={draft.doc}
      pictures={draft.pictures}
      from={me}
      head={
        <>
          <Badge tone="accent" icon="eye">
            Aperçu
          </Badge>
          <span>{note}</span>
        </>
      }
      foot={
        <>
          <span className="rt-reader-info">{docSummary(draft.doc)}</span>
          <Button variant="ghost" onClick={leaveReader}>
            Continuer à écrire
          </Button>
          <Button
            icon="send"
            aria-disabled={action.reason ? true : undefined}
            data-tip={action.reason ?? undefined}
            onClick={() => {
              if (action.reason) return;
              action.run();
            }}
          >
            {action.label}
          </Button>
        </>
      }
    />
  );
}
