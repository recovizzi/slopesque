import { describe, expect, test } from 'vitest';
import type { Vote } from '@slopesque/engines';
import type { CardGameKey, MessageKindData, RoomState } from '@slopesque/shared';
import { activityIcon, activityLabel, roomCall, roomTip } from './room-info';
import { message, roomState, vote as running } from '../../testing/room';

const vote = (v: Partial<Vote>): MessageKindData => ({ kind: 'vote', data: { vote: running(v) } });

function room(o: {
  activity?: RoomState['activity'];
  game?: CardGameKey;
  players?: number;
  turn?: string | null;
  messages?: MessageKindData[];
}): RoomState {
  const game = o.game ?? 'tdc';
  const base = roomState();
  const messages = (o.messages ?? []).map((m, i) => message({ ...m, id: i + 1 }));
  return roomState({
    activity: o.activity ?? { activity: 'chat' },
    chat: { ...base.chat, messages },
    cards: {
      ...base.cards,
      game,
      playerCount: o.players ?? 4,
      seats: [
        { id: 's1', player: 'hugo', scorer: null, bot: '', holder: 'hugo', freedAt: null },
        { id: 's2', player: 'lea', scorer: null, bot: '', holder: 'lea', freedAt: null },
      ],
      [game]: o.turn === undefined ? null : { turn: o.turn },
    },
  });
}

describe('the room as the Salon bubble says it', () => {
  test('its activity: icon and label', () => {
    expect(activityIcon(null)).toBe('chat');
    expect(activityIcon(room({ activity: { activity: 'wheel' } }))).toBe('wheel');
    expect(activityLabel(room({}))).toBe('Chat');
    expect(activityLabel(room({ activity: { activity: 'disk', mode: 'amphi' } }))).toBe('Demi-disque · Amphithéâtre');
    expect(activityLabel(room({ activity: { activity: 'disk', mode: null } }))).toBe('Demi-disque');
    const tarot = { activity: 'cards', cardGame: 'tarot', playerCount: null } as RoomState['activity'];
    expect(activityLabel(room({ activity: tarot, game: 'tarot', players: 5 }))).toBe('Tarot à 5');
    const coinche = { activity: 'cards', cardGame: 'coinche', playerCount: null } as RoomState['activity'];
    expect(activityLabel(room({ activity: coinche, game: 'coinche' }))).toBe('Coinche');
  });
  test('my turn at the table', () => {
    const cards = { activity: 'cards', cardGame: 'tdc', playerCount: null } as RoomState['activity'];
    expect(roomCall(room({ activity: cards, turn: 's2' }), false)).toBe('à toi de jouer');
    expect(roomCall(room({ activity: cards, turn: 's1' }), false)).toBeNull();
    expect(roomCall(room({ activity: cards, turn: null }), false)).toBeNull();
    // the cards' view kept while another activity is played: not a turn
    expect(roomCall(room({ turn: 's2' }), false)).toBeNull();
  });
  test('a vote I can still cast', () => {
    const v = { voters: ['lea', 'hugo'], yesVoters: ['hugo'], noVoters: [] };
    expect(roomCall(room({ messages: [vote(v)] }), false)).toBe('un vote t’attend');
    expect(roomCall(room({ messages: [vote({ ...v, yesVoters: ['hugo', 'lea'] })] }), false)).toBeNull();
    expect(roomCall(room({ messages: [vote({ ...v, result: 'yes' })] }), false)).toBeNull();
    expect(roomCall(room({ messages: [vote({ ...v, voters: ['hugo'] })] }), false)).toBeNull();
  });
  test('a mention, and the tooltip', () => {
    expect(roomCall(room({}), true)).toBe('on te mentionne');
    expect(roomTip(room({}), null)).toBe('Salon · Chat');
    expect(roomTip(room({}), 'on te mentionne')).toBe('Salon · Chat : on te mentionne');
  });
});
