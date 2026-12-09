// What the Propositions' component tests share (not a test): the fake network (`vi.mock('../../app/net', () =>
// import('./test-kit').then(m => m.fakeNet))`), a room's cards as the server pages them, the account and the room.
import type { MemberView, ProposalCardView, ProposalRating, ProposalView } from '@slopesque/shared';
import { useStore } from '../../app/store';
import { account, roomState } from '../../testing/room';

type Handler = (body: unknown) => unknown;
export const calls: [string, unknown][] = [];
export const handlers = new Map<string, Handler>();
export const fakeNet = {
  request: (name: string, body: unknown) => {
    calls.push([name, body]);
    const h = handlers.get(name);
    return Promise.resolve(h ? h(body) : { ok: true, value: null });
  },
  upload: () => Promise.resolve({ ok: false, error: 'non' }),
};

export const NOW = Date.now();
export const MIN = 60_000;
export const rating = (mine: number | null, count: number): ProposalRating =>
  mine === null
    ? { count, mine, othersAverage: null, othersCount: null }
    : { count, mine, othersAverage: 6.4, othersCount: count - 1 };
export const card = (id: number, o: Partial<ProposalCardView> = {}): ProposalCardView => ({
  id,
  author: 'max',
  at: NOW - 60 * MIN,
  editedAt: null,
  title: `Idée ${id}`,
  cardBlocks: [
    { type: 'paragraph', attrs: { align: null }, content: [{ type: 'text', text: `Texte ${id}`, marks: [] }] },
  ],
  thumbnail: null,
  pictures: {},
  mentions: [],
  rating: rating(null, 4),
  ...o,
});
export const view = (c: ProposalCardView): ProposalView => ({
  ...c,
  doc: { v: 1, title: c.title, content: c.cardBlocks },
});
export const members = [
  { id: 'lea', name: 'Léa', hue: 330 },
  { id: 'max', name: 'Max', hue: 200 },
] as MemberView[];

/** The server's pages: the cards, in the order of the sort. */
export function serve(cards: ProposalCardView[], crowns: ProposalCardView[] = cards) {
  handlers.set('proposal:list', b => {
    const { sort, offset } = b as { sort: string; offset: number | null };
    const all = sort === 'crowns' ? crowns : cards;
    const page = all.slice(offset ?? 0, (offset ?? 0) + 2);
    return { ok: true, value: { items: page, more: (offset ?? 0) + 2 < all.length, total: all.length } };
  });
  handlers.set('proposal:get', b => ({ ok: true, value: view(cards.find(c => c.id === (b as { id: number }).id)!) }));
}

/** The player Léa in the room « Les amis du jeudi », connected. */
export function seat() {
  useStore.setState({
    account: account({ id: 'lea', name: 'Léa' }),
    room: roomState({
      room: { key: 'ABCD-EFGH', name: 'Les amis du jeudi', createdAt: 0 },
      members,
    }),
    conn: 'ok',
  });
}
