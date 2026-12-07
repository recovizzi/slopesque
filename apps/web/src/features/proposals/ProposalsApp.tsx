// The Propositions app (openspec: add-proposals-app): the room's small forum. Its head (the
// icon and « Propositions » on one line, « CSV » at the right), the choice of order and the count, the folded cards — 20 per page,
// « Afficher les plus anciennes » at the end —, « Nouvelle proposition » at the bottom, which opens the Texte riche's
// editor in its place (Write.tsx); the reader (reader.tsx) over the panel. The list follows the room live: a new one
// on top, the rest in place (a rating never moves a card under the pointer), a red dot on its bubble when it is open
// but not shown. Its data is the room's: it is mounted again when the room changes. Loaded with its own chunk.
import { Fragment, useEffect, useEffectEvent, useMemo, useState } from 'react';
import type { MemberView } from '@slopesque/shared';
import { onProposal } from '../../app/proposal-live';
import { useStore } from '../../app/store';
import { Button, EmptyState, LoadingState, Note, ScrollArea } from '../../design';
import { useAppDot, useAppSlot } from '../apps/api';
import { useAppRequest } from '../apps/open';
import { leaveReader } from '../richtext/reader/store';
import { Bar } from './Bar';
import { DeleteDialog, type Doomed } from './DeleteDialog';
import { Head } from './Head';
import { openEdit } from './edit';
import { EDITING } from './memory';
import { type Sort } from './list';
import { APP, WORDS } from './model';
import { ProposalCard } from './ProposalCard';
import { readProposal } from './reader';
import { useProposals } from './store';
import { Write } from './Write';
import { useRoomKey } from '../../app/session';

const NONE: MemberView[] = [];

export function ProposalsApp() {
  const room = useRoomKey();
  if (!room) return <EmptyState icon="bulb">{WORDS.noRoom}</EmptyState>;
  return <Proposals key={room} room={room} />;
}

function Proposals({ room }: { room: string }) {
  const me = useStore(s => s.account?.id ?? '');
  const online = useStore(s => s.conn === 'ok');
  const list = useProposals(s => s.list),
    failed = useProposals(s => s.failed),
    paging = useProposals(s => s.paging);
  const roster = useStore(s => s.room?.members ?? NONE);
  const members = useMemo(() => new Map(roster.map(m => [m.id, m])), [roster]);
  const [sort, setSort] = useState<Sort>('date');
  const [editing, setEditing] = useAppSlot(EDITING);
  const [writing, setWriting] = useState(false);
  const [doomed, setDoomed] = useState<Doomed | null>(null);
  const dot = useAppDot(APP);

  const reload = useEffectEvent(() => void useProposals.getState().load(room, sort));
  // the first page: when the app opens, and again after each reconnection; the list is dropped when the app closes
  useEffect(() => () => useProposals.getState().reset(), []);
  useEffect(() => {
    if (online) reload();
  }, [online, room]);
  // the room's events: a new proposition of another player lights the bubble while the app is not shown
  useEffect(
    () =>
      onProposal(e => {
        useProposals.getState().apply(e);
        if (e.type === 'added' && e.card.author !== me) dot();
      }),
    [me, dot],
  );

  // an edit asked (the reader's « Modifier »), a proposition to read (the chat's line)
  const startEdit = async (id: number) => {
    const opened = await openEdit(id);
    if (!opened) return;
    leaveReader();
    setEditing(opened);
  };
  useAppRequest(APP, r => {
    if ('open' in r) readProposal(room, r.open);
    else void startEdit(r.edit);
  });

  const close = () => {
    setWriting(false);
    setEditing(null);
  };
  if (writing || editing) return <Write editing={editing} onClose={close} />;

  const cards = list?.items ?? [];
  return (
    <div className="proposal-app">
      <Head members={members} empty={!!list && !cards.length} online={online} />
      {!list ? (
        <LoadingState>{online ? 'Les propositions…' : WORDS.offline}</LoadingState>
      ) : !cards.length ? (
        <EmptyState
          icon="bulb"
          framed
          className="proposal-empty"
          action={<Button onClick={() => setWriting(true)}>{WORDS.create}</Button>}
        >
          {WORDS.empty}
          <span className="proposal-keep">{WORDS.keep}</span>
        </EmptyState>
      ) : (
        <>
          <Bar
            sort={sort}
            count={list.total}
            onSort={v => {
              setSort(v);
              void useProposals.getState().load(room, v);
            }}
          />
          <ScrollArea className="proposal-scroll" viewClassName="proposal-list">
            {cards.map((card, i) => (
              <Fragment key={card.id}>
                {sort === 'crowns' && i === list.split && <span className="proposal-section">{WORDS.unrated}</span>}
                <ProposalCard
                  card={card}
                  me={me}
                  members={members}
                  offline={!online}
                  onOpen={id => readProposal(room, id)}
                  onRate={(id, v) => void useProposals.getState().rate(id, v)}
                  onEdit={id => void startEdit(id)}
                  onDelete={c => setDoomed({ id: c.id, title: c.title, at: c.at, reviews: c.rating.count })}
                />
              </Fragment>
            ))}
            {list.more ? (
              <Button
                variant="ghost"
                size="sm"
                icon="chevronDown"
                busy={paging}
                className="proposal-more"
                onClick={() => void useProposals.getState().older()}
              >
                {WORDS.older}
              </Button>
            ) : (
              <span className="proposal-end">{WORDS.end}</span>
            )}
          </ScrollArea>
          <div className="proposal-bottom">
            <span className="proposal-hint">{WORDS.hint}</span>
            <Button icon="plus" className="proposal-create" onClick={() => setWriting(true)}>
              {WORDS.create}
            </Button>
          </div>
        </>
      )}
      {failed && !list && online && <Note tone="alert">{failed}</Note>}
      {doomed && <DeleteDialog doomed={doomed} onCancel={() => setDoomed(null)} onDeleted={() => setDoomed(null)} />}
    </div>
  );
}
