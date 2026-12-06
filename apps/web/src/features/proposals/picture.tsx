// A proposition's pictures in the image viewer (openspec: add-proposals-app, « Lire une proposition »: « une image dans
// la visionneuse »): the viewer's source `proposal`, the n-th media of a proposition's document (an image, a GIF; never
// a sticker), opened from the reader. It follows its proposition live (live-proposal.ts): the picture taken off by an
// edit closes the viewer with the viewer's Toast; the proposition removed closes it silently (the reader, under it,
// says so). Its info box shows the author, the time and the title; no reply bar (a proposition is not a message), and
// the pencil's drawing stays in Dessin.
import { useMemo } from 'react';
import { useStore } from '../../app/store';
import { registerViewerSource, openViewer, type ViewerPlace } from '../chat/viewer/sources';
import { ViewerFrame } from '../chat/viewer/ViewerFrame';
import { docMediaPicture } from '../richtext/viewer-picture';
import { useLiveProposal, viewOf } from './live-proposal';

/** A picture of a proposition of the room: its id, and the picture's rank among its document's media. */
export interface ProposalPictureKey {
  id: number;
  n: number;
}
declare module '../chat/viewer/sources' {
  interface ViewerKeys {
    proposal: ProposalPictureKey;
  }
}

registerViewerSource('proposal', { render: (key, place) => <ProposalPicture {...key} place={place} /> });

/** A click on a picture of the proposition read: the viewer. */
export const viewProposalPicture = (id: number, n: number) => openViewer('proposal', { id, n });

function ProposalPicture({ id, n, place }: ProposalPictureKey & { place: ViewerPlace }) {
  const here = useStore(s => s.room?.room.key === place.room);
  const [loaded] = useLiveProposal(id, here);
  const view = viewOf(loaded);
  // undefined while it comes; null once gone (the proposition, or its picture)
  const pic = useMemo(
    () => (view ? docMediaPicture(view.doc, view.pictures, n) : loaded === null ? undefined : null),
    [view, loaded, n],
  );
  const lost = loaded === 'gone' ? null : loaded && 'error' in loaded ? loaded.error : undefined;
  return (
    <ViewerFrame
      place={place}
      pic={pic}
      lost={lost}
      author={view?.author ?? null}
      at={view?.at ?? 0}
      text={view?.title ?? null}
      back={null}
    />
  );
}
