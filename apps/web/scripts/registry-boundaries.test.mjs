import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { protocolKeys, registryProblems } from './registry-boundaries.mjs';

const KEYS = { activities: ['chat', 'disk', 'wheel', 'cards'], games: ['tdc', 'tarot', 'holdem', 'coinche'] };
const check = files => registryProblems(Object.keys(files), f => files[f], KEYS);

describe('the activities’ and the card games’ registries', () => {
  it('reads the keys from the protocol', () => {
    const k = protocolKeys(path.resolve(import.meta.dirname, '../../../packages/shared/src/protocol'));
    expect(k.activities).toEqual(KEYS.activities);
    expect([...k.games].sort()).toEqual([...KEYS.games].sort());
  });
  it('accepts the registries, the chat in the shell, a game’s folder, the kit and the tests', () => {
    expect(
      check({
        'app/activity.ts': 'myTurn?: (room: RoomState) => boolean;',
        'features/apps/room-info.ts': 'ACTIVITIES[room.activity.activity].myTurn?.(room);',
        'app/activities.ts': "import { CARDS_ACTIVITY } from '../features/cards/activity';\nconst A = { disk: D };",
        'app/Stage.tsx':
          "const act = useStore(s => s.room?.activity.activity ?? 'chat');\nimport { Chat } from '../features/chat/Chat';",
        'app/styles.ts': "import '../features/cards/tarot/tarot.css';",
        'app/kit/cards/Tarot.tsx': "const g = 'tarot';",
        'app/hooks.test.ts': "expect(x).toBe('disk');",
        'features/cards/games.ts':
          "import { TAROT_GAME } from './tarot/game';\nexport const CARD_UI = { tarot: TAROT_GAME };",
        'features/cards/tarot/game.tsx': "key: 'tarot',",
        'features/cards/CardsStage.tsx': 'const { Table } = cardGame(want); // the tarot, the holdem',
      }),
    ).toEqual([]);
  });
  it('refuses an activity’s folder, key or property in the shell, and a game anywhere in it', () => {
    const p = check({
      'app/Stage.tsx': "import { DiskStage } from '../features/disk/DiskStage';\nif (act === 'wheel') x();",
      'app/settings/GameTab.tsx': 'const game = room.cards.game;\nconst T = { disk: 1 };',
      'app/LeftDrawer.tsx': 'const t = "tarot";',
      'app/activity.ts': 'cards: Pick<RoomState["cards"], "game">;',
    });
    expect(p).toHaveLength(6);
    expect(p[0]).toMatch(/^app\/Stage\.tsx:1: the shell \(app\/\) imports features\/disk\/DiskStage/);
    expect(p[1]).toMatch(/^app\/Stage\.tsx:2: .* names « wheel »/);
    expect(p[2]).toMatch(/^app\/settings\/GameTab\.tsx:1: .* names « cards »/);
    expect(p[3]).toMatch(/^app\/settings\/GameTab\.tsx:2: .* names « disk »/);
    expect(p[4]).toMatch(/^app\/LeftDrawer\.tsx:1: .* names « tarot »/);
    expect(p[5]).toMatch(/^app\/activity\.ts:1: .* names « cards »/); // the contract is in the shell zone
  });
  it('refuses an activity or a game named in the Salon bubble’s reading of the room', () => {
    const p = check({
      'features/apps/room-info.ts': "if (room.activity.activity === 'cards') return room.cards.seats;",
    });
    expect(p).toHaveLength(2);
    expect(p[0]).toMatch(/^features\/apps\/room-info\.ts:1: the Salon bubble .* names « cards »/);
  });
  it('refuses a game’s folder or key in the card table', () => {
    const p = check({
      'features/cards/useCardsQueue.tsx':
        "import { holdemStep } from './holdem/holdem-step';\nif (v.game === 'holdem') x(v.holdem);",
    });
    expect(p).toHaveLength(3);
    expect(p[0]).toMatch(
      /useCardsQueue\.tsx:1: the card table \(features\/cards\/\) imports features\/cards\/holdem\/holdem-step/,
    );
    expect(p[1]).toMatch(/useCardsQueue\.tsx:2: .* names « holdem »/);
  });
});
