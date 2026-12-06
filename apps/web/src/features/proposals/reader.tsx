// A proposition in the reader (openspec: add-proposals-app, « Lire une proposition »): the reader's source `proposal`,
// a proposition by its room and id, fetched in full (`proposal:get`) and followed live (an edit, a rating, its
// removal: live-proposal.ts). Its head: its author, « Proposition », its time and « (modifiée à …) »; the document (an
// image opens the image viewer over it: picture.tsx); its foot: the crowns in large and their words, and for its
// author the 15 minutes of « Modifier · encore N min » and « Supprimer ». It closes when the proposition is gone (a
// Toast) and when the room changes.
import { useEffect, useRef, useState } from 'react';
import type { ProposalRating, ProposalView } from '@slopesque/shared';
import { useServerNow } from '../../app/hooks';
import { useStore } from '../../app/store';
import { Button, Timestamp } from '../../design';
import { openApp } from '../apps/open';
import { ReaderFrame } from '../richtext/reader/ReaderFrame';
import { closeReader, leaveReader, openReader, registerReaderSource } from '../richtext/reader/store';
import { useDocContext } from '../richtext/useDocContext';
import { Byline } from './Byline';
import { DeleteDialog } from './DeleteDialog';
import { useLiveProposal, viewOf } from './live-proposal';
import { APP, ownLeft, WORDS } from './model';
import { viewProposalPicture } from './picture';
import { Rating } from './Rating';
import { useProposals } from './store';

/** A proposition of the room: its room's key and its id. */
export interface ProposalKey {
  room: string;
  id: number;
}
declare module '../richtext/reader/store' {
  interface ReaderKeys {
    proposal: ProposalKey;
  }
}

registerReaderSource('proposal', {
  render: (key, leaving) => <ReadProposal key={`${key.room}:${key.id}`} {...key} leaving={leaving} />,
});

/** « Lire »: the proposition, in the reader. */
export const readProposal = (room: string, id: number) => openReader('proposal', { room, id });

function ReadProposal({ room, id, leaving }: ProposalKey & { leaving: boolean }) {
  const here = useStore(s => s.room?.room.key === room);
  const me = useStore(s => s.account?.id ?? '');
  const online = useStore(s => s.conn === 'ok');
  const [loaded, setLoaded] = useLiveProposal(id, here);
  const view = viewOf(loaded);
  const mine = useRef(false); // I deleted it: its removal is no news

  useEffect(() => {
    if (!here) return closeReader();
    if (loaded === 'gone') {
      if (!mine.current) useStore.getState().toast(WORDS.gone, 'neutral');
      closeReader();
    } else if (loaded && 'error' in loaded) {
      useStore.getState().fail(loaded.error);
      closeReader();
    }
  }, [here, loaded]);
  if (!here || !view) return null;
  return (
    <ReadView
      view={view}
      me={me}
      online={online}
      leaving={leaving}
      onRating={r => setLoaded({ view: { ...view, rating: r } })}
      onDeleted={() => {
        mine.current = true;
        leaveReader();
      }}
    />
  );
}

function ReadView(p: {
  view: ProposalView;
  me: string;
  online: boolean;
  leaving: boolean;
  onRating: (r: ProposalRating) => void;
  onDeleted: () => void;
}) {
  const { view } = p;
  const now = useServerNow(5000);
  const c = useDocContext(view.author);
  const left = ownLeft(view, p.me, now);
  const who = view.author ? c.members.get(view.author) : undefined;
  const [deleting, setDeleting] = useState(false);
  async function rate(value: number) {
    const before = view.rating;
    p.onRating({ ...before, mine: value, count: before.mine === null ? before.count + 1 : before.count });
    const r = await useProposals.getState().rate(view.id, value);
    p.onRating(r ?? before);
  }
  return (
    <ReaderFrame
      label={`Proposition de ${who?.name ?? WORDS.former} : ${view.title}`}
      leaving={p.leaving}
      busy={deleting}
      doc={view.doc}
      pictures={view.pictures}
      from={view.author}
      onPicture={n => viewProposalPicture(view.id, n)}
      head={
        <>
          <Byline author={view.author} me={p.me} members={c.members} />
          <span>Proposition</span>
          <Timestamp at={view.at} />
          {view.editedAt !== null && (
            <span>
              (modifiée à <Timestamp at={view.editedAt} />)
            </span>
          )}
        </>
      }
      foot={
        <>
          <Rating
            className="proposal-reader-rate"
            size="lg"
            title={view.title}
            rating={view.rating}
            offline={!p.online}
            onRate={v => void rate(v)}
          />
          {left > 0 && (
            <>
              <Button
                variant="ghost"
                icon="pencil"
                disabled={!p.online}
                data-tip={p.online ? undefined : WORDS.offline}
                onClick={() => openApp(APP, { edit: view.id })}
              >
                Modifier · encore {left} min
              </Button>
              <Button variant="danger" icon="trash" disabled={!p.online} onClick={() => setDeleting(true)}>
                Supprimer
              </Button>
            </>
          )}
        </>
      }
    >
      {deleting && (
        <DeleteDialog
          doomed={{ id: view.id, title: view.title, at: view.at, reviews: view.rating.count }}
          onCancel={() => setDeleting(false)}
          onDeleted={() => {
            setDeleting(false);
            p.onDeleted();
          }}
        />
      )}
    </ReaderFrame>
  );
}
