// A chat poll's message as each reader gets it (rule 4: the server never sends what a player may not see): the view of
// a page or a join (messageView) and the one sent to each player when it changes (pollMessageFor), for every state of
// a poll — open or closed, public or secret, with its outcome — and every reader: its author, a player who answered,
// one who did not, nobody (a view sent to everyone). The JSON sent is pinned byte for byte by the snapshot; a secret
// poll never names who answered.
import { describe, expect, it } from 'vitest';
import { Poll } from '@slopesque/engines';
import type { MessageView } from '@slopesque/shared';
import type { messages, StoredChatPoll } from '../../src/db/schema.js';
import { pollData, pollMessageFor } from '../../src/activities/poll/poll-view.js';
import { messageView } from '../../src/messages/message-views.js';

type Row = typeof messages.$inferSelect;
const AT = new Date(Date.UTC(2026, 11, 1, 12));
const row = (cp: StoredChatPoll): Row => ({
  id: 41,
  roomId: 'r',
  authorId: 'author',
  kind: 'poll',
  text: cp.poll.question,
  mediaId: null,
  mediaKind: null,
  gif: null,
  replyTo: null,
  data: { chatPoll: cp },
  scope: null,
  editedAt: null,
  rewrittenAt: null,
  editOpenedAt: null,
  createdAt: AT,
});
/** The view of a page or a join, as `me` reads it (null: a view sent to everyone), the poll's view said as the server
 *  says it (ChatPolls). */
const pageView = (cp: StoredChatPoll, me: string | null): MessageView =>
  messageView(row(cp), {}, null, undefined, { me, kinds: new Map([['poll', pollData]]) });
/** The view sent to `me` when the poll changes: the view for everyone, his poll's view in it. */
const sentView = (cp: StoredChatPoll, me: string): MessageView => pollMessageFor(pageView(cp, null), cp, me);

const choices = {
  kind: 'choices' as const,
  question: 'On mange où ?',
  choices: ['Pizza', 'Sushi'],
  pictures: [null, null],
};
const answers = { author: 1, ann: 0, bob: 1, cid: 0, dan: 1 };
const poll = (over: Partial<StoredChatPoll>): StoredChatPoll => ({
  poll: choices,
  author: 'author',
  secret: false,
  seconds: 300,
  deadline: AT.getTime() + 300_000,
  min: 3,
  answers,
  closed: false,
  outcome: null,
  ...over,
});
const closed = (secret: boolean) =>
  poll({ secret, closed: true, outcome: Poll.outcome({ ...choices, answers }, 'author') });
const STATES = {
  'open, public': poll({}),
  'open, secret': poll({ secret: true }),
  'closed, public': closed(false),
  'closed, secret': closed(true),
};
const READERS = ['author', 'ann', 'zoe'];
const ACCOUNTS = Object.keys(answers);

describe('a chat poll’s message, reader by reader', () => {
  for (const [state, cp] of Object.entries(STATES))
    it(`${state}: the same JSON whichever way it is sent`, () => {
      const views = Object.fromEntries([
        ['nobody', JSON.stringify(pageView(cp, null))],
        ...READERS.flatMap(me => [
          [`page ${me}`, JSON.stringify(pageView(cp, me))],
          [`sent ${me}`, JSON.stringify(sentView(cp, me))],
        ]),
      ]);
      expect(views).toMatchSnapshot();
      for (const me of READERS) expect(views[`sent ${me}`]).toBe(views[`page ${me}`]);
      if (cp.secret)
        for (const [who, json] of Object.entries(views))
          for (const id of ACCOUNTS.filter(a => a !== 'author'))
            expect(json, `${who} reads ${id}`).not.toContain(`"${id}"`);
    });
});
