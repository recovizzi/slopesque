// What the Propositions' component tests share (not a test): the fake network (`vi.mock('../../app/net', () =>
// import('./test-kit').then(m => m.fakeNet))`), a room's cards as the server pages them, the account and the room.
import type {
  AccountView,
  MemberView,
  ProposalCardView,
  ProposalRating,
  ProposalView,
  RoomState,
} from '@slopesque/shared';
import { useStore } from '../../app/store';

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
    ? { count, mine, others: null, othersCount: null }
    : { count, mine, others: 6.4, othersCount: count - 1 };
export const card = (id: number, o: Partial<ProposalCardView> = {}): ProposalCardView => ({
  id,
  author: 'max',
  at: NOW - 60 * MIN,
  editedAt: null,
  title: `Idée ${id}`,
  card: [{ type: 'paragraph', attrs: { align: null }, content: [{ type: 'text', text: `Texte ${id}`, marks: [] }] }],
  thumb: null,
  pictures: {},
  mentions: [],
  rating: rating(null, 4),
  ...o,
});
export const view = (c: ProposalCardView): ProposalView => ({
  ...c,
  doc: { v: 1, title: c.title, content: c.card },
});
export const members = [
  { id: 'lea', name: 'Léa', hue: 330 },
  { id: 'max', name: 'Max', hue: 200 },
] as MemberView[];

/** The server's pages: the cards, in the order of the sort. */
export function serve(cards: ProposalCardView[], crowns: ProposalCardView[] = cards) {
  handlers.set('proposal:list', b => {
    const { sort, after } = b as { sort: string; after: number | null };
    const all = sort === 'crowns' ? crowns : cards;
    const page = all.slice(after ?? 0, (after ?? 0) + 2);
    return { ok: true, value: { items: page, more: (after ?? 0) + 2 < all.length, total: all.length } };
  });
  handlers.set('proposal:get', b => ({ ok: true, value: view(cards.find(c => c.id === (b as { id: number }).id)!) }));
}

/** The player Léa in the room « Les amis du jeudi », connected. */
export function seat() {
  useStore.setState({
    account: { id: 'lea', name: 'Léa' } as AccountView,
    room: {
      room: { key: 'ABCD-EFGH', name: 'Les amis du jeudi', createdAt: 0 },
      members,
    } as Partial<RoomState> as RoomState,
    conn: 'ok',
  });
}
