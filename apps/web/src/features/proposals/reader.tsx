// A proposition in the reader (openspec: add-proposals-app, « Lire une proposition »): the reader's source `proposal`,
// a proposition by its room and id, fetched in full (`proposal:get`) and followed live (an edit, a rating, its
// removal). Its head: its author, « Proposition », its time and « (modifiée à …) »; the document; its foot: the crowns
// in large and their words, and for its author the 15 minutes of « Modifier · encore N min » and « Supprimer ». It
// closes when the proposition is gone (a Toast) and when the room changes.
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import type { ProposalRating, ProposalView } from '@slopesque/shared';
import { useServerNow } from '../../app/hooks';
import { onProposal } from '../../app/proposal-live';
import { request } from '../../app/net';
import { useStore } from '../../app/store';
import { Button, Timestamp } from '../../design';
import { openApp } from '../apps/open';
import { ReaderFrame } from '../richtext/reader/ReaderFrame';
import { closeReader, leaveReader, openReader, registerReaderSource } from '../richtext/reader/store';
import { useDocContext } from '../richtext/useDocContext';
import { Byline } from './Byline';
import { DeleteDialog } from './DeleteDialog';
import { APP, ownLeft, WORDS } from './model';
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

type Loaded = { view: ProposalView } | 'gone' | null;

function ReadProposal({ room, id, leaving }: ProposalKey & { leaving: boolean }) {
  const here = useStore(s => s.room?.room.key === room);
  const me = useStore(s => s.account?.id ?? '');
  const online = useStore(s => s.conn === 'ok');
  const [loaded, setLoaded] = useState<Loaded>(null);
  const view = loaded && loaded !== 'gone' ? loaded.view : null;
  const turn = useRef(0);
  const mine = useRef(false); // I deleted it: its removal is no news

  const fetchIt = useEffectEvent(() => {
    const at = ++turn.current;
    void request('proposal:get', { id }).then(r => {
      if (at !== turn.current) return;
      if (r.ok) return setLoaded({ view: r.value });
      useStore.getState().fail(r.error);
      closeReader();
    });
  });
  const removed = useEffectEvent(() => setLoaded('gone'));
  useEffect(() => {
    if (!here) return closeReader();
    fetchIt();
    return onProposal(e => {
      if (e.type === 'removed' && e.id === id) removed();
      else if (e.type === 'edited' && e.card.id === id) fetchIt();
      else if (e.type === 'rated' && e.id === id)
        setLoaded(l => (l && l !== 'gone' ? { view: { ...l.view, rating: e.rating } } : l));
    });
  }, [here, id]);
  useEffect(() => {
    if (loaded !== 'gone') return;
    if (!mine.current) useStore.getState().toast(WORDS.gone, 'neutral');
    closeReader();
  }, [loaded]);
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
