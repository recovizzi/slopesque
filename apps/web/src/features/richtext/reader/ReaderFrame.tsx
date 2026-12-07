// The reader's frame (openspec: add-richtext-app, « Lire un document en entier », « Aperçu »; add-proposals-app, design
// decision 2): the library's large reading window over everything under the panel's header, a document in it rendered
// by React (view/DocView), its links through the chat's menu (where to open them, never a tab at once), an image
// opening what its source says (the image viewer, over the reader). The head and the foot are its source's (the
// chat: its author, its reactions, « Répondre »; the preview: its badge, the editor's action). While a menu, the image
// viewer or a window of the source is open, Escape is theirs.
import type { ReactNode } from 'react';
import type { DocPicture, RichDoc } from '@slopesque/shared';
import { Reader } from '../../../design';
import { useViewer } from '../../viewer/sources';
import { useLinkMenu } from '../../pickers/LinkMenu';
import { useDocContext } from '../useDocContext';
import type { DocContext } from '../view/DocInline';
import { DocView } from '../view/DocView';
import { closeReader, leaveReader } from './store';

export interface ReaderFrameProps {
  /** The window's name for assistive technologies (« Document de Léa : Règles »). */
  label: string;
  leaving: boolean;
  doc: RichDoc;
  pictures: Record<string, DocPicture | null>;
  /** Its author (whether a mention is mine) and who its « @activity » froze. */
  from: string | null;
  participants?: readonly string[];
  head: ReactNode;
  foot: ReactNode;
  /** A picture of the document clicked (an image, a GIF: its rank among the media); absent: nothing opens. */
  onPicture?: DocContext['onPicture'];
  /** A window of the source open over the reader (an emoji picker): Escape is its own. */
  busy?: boolean;
  /** What the source opens over the reader (its windows). */
  children?: ReactNode;
}

export function ReaderFrame(p: ReaderFrameProps) {
  const viewer = useViewer(s => s.target !== null);
  const links = useLinkMenu(leaveReader);
  const c = useDocContext(p.from, p.participants, { onLink: links.ask, onPicture: p.onPicture });
  return (
    <Reader
      label={p.label}
      className="rt-reader"
      onDismiss={leaveReader}
      leaving={p.leaving}
      onClosed={closeReader}
      escape={!viewer && !p.busy && !links.menu}
      head={p.head}
      foot={p.foot}
    >
      <DocView doc={p.doc} pictures={p.pictures} c={c} />
      {links.menu}
      {p.children}
    </Reader>
  );
}
