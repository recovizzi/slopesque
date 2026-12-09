// The rows the migration 0017_wire_names rewrites, one of each shape (each field there and not, null, another kind of
// message), with what it makes of them; and the reverse rewrite (design.md, decision 5, « Retour arrière »): the same
// statements, the names swapped. Read by migrations.test.ts.

type Json = Record<string, unknown> | null;
/** A row before, after the migration, and after the reverse one (`back`, when it isn't `before`). */
export interface Shape {
  before: Json;
  after: Json;
  back?: Json;
}

const poll = (pictures: string, rest: object) => ({
  poll: {
    kind: 'choices',
    question: 'Où ?',
    choices: ['A', 'B'],
    [pictures]: [{ kind: 'image', src: 's', w: 1, h: 1 }, null],
  },
  deadline: 10,
  ...rest,
});
const ranked = { ranked: [{ key: '0', label: 'A', ids: ['h'], value: 1 }], winner: '0', tie: false };
const youtube = (name: string, id: string | null) => ({
  preview: {
    kind: id ? 'video' : 'card',
    url: 'https://e.test/',
    site: 'e',
    title: 't',
    text: null,
    image: null,
    [name]: id,
  },
  mentions: [],
});

/** `messages`: its kind and its data. */
export const MESSAGES: (Shape & { kind: string })[] = [
  {
    kind: 'poll', // closed, from the former activity: its host its author, its tie broken by him
    before: { chatPoll: poll('pics', { host: 'h', closed: true, outcome: { ...ranked, hostEdge: true } }) },
    after: { chatPoll: poll('pictures', { author: 'h', closed: true, outcome: { ...ranked, authorEdge: true } }) },
    back: { chatPoll: poll('pics', { author: 'h', closed: true, outcome: { ...ranked, hostEdge: true } }) },
  },
  {
    kind: 'poll', // open (no outcome yet), its author known, a host null beside
    before: { chatPoll: poll('pics', { author: 'a', host: null, closed: false, outcome: null }) },
    after: { chatPoll: poll('pictures', { author: 'a', closed: false, outcome: null }) },
    back: { chatPoll: poll('pics', { author: 'a', closed: false, outcome: null }) },
  },
  {
    kind: 'poll', // its author null, a host: the host
    before: { chatPoll: poll('pics', { author: null, host: 'h', outcome: null }) },
    after: { chatPoll: poll('pictures', { author: 'h', outcome: null }) },
    back: { chatPoll: poll('pics', { author: 'h', outcome: null }) },
  },
  {
    kind: 'vote', // an activity proposed, decided
    before: {
      vote: {
        ...{ kind: 'activity', by: 'a', label: 'propose', voters: ['a', 'b'], result: 'yes' },
        ...{ choice: { activity: 'cards', cardGame: 'tarot', players: 5 }, yes: ['a', 'b'], no: [], ends: 20 },
      },
    },
    after: {
      vote: {
        ...{ kind: 'activity', by: 'a', label: 'propose', voters: ['a', 'b'], result: 'yes' },
        ...{ choice: { activity: 'cards', cardGame: 'tarot', playerCount: 5 }, yesVoters: ['a', 'b'], noVoters: [] },
        deadline: 20,
      },
    },
  },
  {
    kind: 'vote', // a /kick, no choice
    before: {
      vote: { kind: 'kick', by: 'a', target: 'b', label: 'k', voters: ['a', 'c'], yes: [], no: ['c'], ends: 5 },
    },
    after: {
      vote: {
        kind: 'kick',
        by: 'a',
        target: 'b',
        label: 'k',
        voters: ['a', 'c'],
        yesVoters: [],
        noVoters: ['c'],
        deadline: 5,
      },
    },
  },
  { kind: 'text', before: youtube('youtube', 'abc'), after: youtube('videoId', 'abc') },
  { kind: 'text', before: youtube('youtube', null), after: youtube('videoId', null) },
  { kind: 'doc', before: { doc: { blocks: [] }, mentions: [] }, after: { doc: { blocks: [] }, mentions: [] } },
  // another kind keeps a poll's or a vote's names (none is read there)
  {
    kind: 'text',
    before: { chatPoll: { poll: { pics: [] }, host: 'h' } },
    after: { chatPoll: { poll: { pics: [] }, host: 'h' } },
  },
  { kind: 'system', before: { vote: { yes: [] } }, after: { vote: { yes: [] } } },
  { kind: 'media', before: null, after: null },
  {
    kind: 'poll', // already in the new names: untouched
    before: { chatPoll: poll('pictures', { author: 'a', outcome: { ...ranked, authorEdge: false } }) },
    after: { chatPoll: poll('pictures', { author: 'a', outcome: { ...ranked, authorEdge: false } }) },
    back: { chatPoll: poll('pics', { author: 'a', outcome: { ...ranked, hostEdge: false } }) },
  },
];

/** `palmares`: a result's data. */
export const PALMARES: Shape[] = [
  {
    before: { account: 'p', won: true, pts: 70, taker: true, partner: false, humans: 2 },
    after: { player: 'p', won: true, points: 70, taker: true, partner: false, humanCount: 2 },
  },
  {
    before: { account: 'p', won: false, place: 2, of: 4, pts: -10, humans: 3 },
    after: { player: 'p', won: false, place: 2, playerCount: 4, points: -10, humanCount: 3 },
  },
  { before: { account: 'p', won: true, role: 'president' }, after: { player: 'p', won: true, role: 'president' } },
  {
    before: { player: 'q', won: false, points: 0, humanCount: 1 },
    after: { player: 'q', won: false, points: 0, humanCount: 1 },
    back: { account: 'q', won: false, pts: 0, humans: 1 },
  },
];

/** `rooms`: its rules. */
export const ROOMS: Shape[] = [
  {
    before: { activity: { activity: 'cards', cardGame: 'tarot', players: 5 }, scope: 3 },
    after: { activity: { activity: 'cards', cardGame: 'tarot', playerCount: 5 }, scope: 3 },
  },
  {
    before: { activity: { activity: 'cards', cardGame: 'tdc', players: null } },
    after: { activity: { activity: 'cards', cardGame: 'tdc', playerCount: null } },
  },
  { before: { activity: { activity: 'disk', mode: 'ray' } }, after: { activity: { activity: 'disk', mode: 'ray' } } },
  { before: { cards: { bots: 'fort' } }, after: { cards: { bots: 'fort' } } },
];

/** The migration undone (design.md, decision 5): a poll's host is not given back — its author, the reader's first
 *  choice, is enough. */
export const WIRE_NAMES_REVERSE = `
UPDATE "messages" SET "data" = jsonb_set("data" #- '{chatPoll,outcome,authorEdge}',
  '{chatPoll,outcome,hostEdge}', "data" #> '{chatPoll,outcome,authorEdge}')
WHERE "kind" = 'poll' AND ("data" #> '{chatPoll,outcome}') ? 'authorEdge';--> statement-breakpoint
UPDATE "messages" SET "data" = jsonb_set("data" #- '{chatPoll,poll,pictures}',
  '{chatPoll,poll,pics}', "data" #> '{chatPoll,poll,pictures}')
WHERE "kind" = 'poll' AND ("data" #> '{chatPoll,poll}') ? 'pictures';--> statement-breakpoint
UPDATE "messages" SET "data" = jsonb_set("data", '{vote}', (("data" -> 'vote') - 'yesVoters' - 'noVoters' - 'deadline')
  || jsonb_build_object('yes', COALESCE("data" #> '{vote,yesVoters}', '[]'::jsonb),
    'no', COALESCE("data" #> '{vote,noVoters}', '[]'::jsonb), 'ends', "data" #> '{vote,deadline}'))
WHERE "kind" = 'vote' AND ("data" -> 'vote') ?| array['yesVoters', 'noVoters', 'deadline'];--> statement-breakpoint
UPDATE "messages" SET "data" = jsonb_set("data" #- '{vote,choice,playerCount}', '{vote,choice,players}',
  "data" #> '{vote,choice,playerCount}')
WHERE "kind" = 'vote' AND ("data" #> '{vote,choice}') ? 'playerCount';--> statement-breakpoint
UPDATE "messages" SET "data" = jsonb_set("data" #- '{preview,videoId}', '{preview,youtube}',
  "data" #> '{preview,videoId}')
WHERE ("data" -> 'preview') ? 'videoId';--> statement-breakpoint
UPDATE "palmares" SET "data" = ("data" - 'player' - 'points' - 'playerCount' - 'humanCount') || jsonb_strip_nulls(
  jsonb_build_object('account', "data" -> 'player', 'pts', "data" -> 'points', 'of', "data" -> 'playerCount',
    'humans', "data" -> 'humanCount'))
WHERE "data" ?| array['player', 'points', 'playerCount', 'humanCount'];--> statement-breakpoint
UPDATE "rooms" SET "rules" = jsonb_set("rules" #- '{activity,playerCount}', '{activity,players}',
  "rules" #> '{activity,playerCount}')
WHERE "rules" #>> '{activity,activity}' = 'cards' AND ("rules" -> 'activity') ? 'playerCount';
`;
