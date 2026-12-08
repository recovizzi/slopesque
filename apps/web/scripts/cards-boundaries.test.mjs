import { describe, expect, it } from 'vitest';
import { cardsBoundaryProblems } from './cards-boundaries.mjs';

const check = files => cardsBoundaryProblems(Object.keys(files), f => files[f]);

describe("the card table's boundary", () => {
  it('accepts its faces, the table itself and the shell', () => {
    expect(
      check({
        'features/decks/Piles.tsx': "import { BackFace, TrumpCard } from '../cards/faces';",
        'features/decks/x.test.tsx': "import { SeatPill } from '../cards/faces/index';",
        'features/cards/tarot/TarotCard.tsx': "import { TrumpCard } from '../faces';\nimport { cls } from './model';",
        'app/kit/cards/Faces.tsx': "import { MiniCard } from '../../../features/cards/tarot/TarotCard';",
      }),
    ).toEqual([]);
  });
  it('refuses a game, the common table and the faces’ own files', () => {
    const p = check({
      'features/decks/FrameSheet.tsx': [
        "import { TarotCard } from '../cards/tarot/TarotCard';",
        "import { SeatPill } from '../cards/SeatPill';",
        "import { TrumpCard } from '../cards/faces/TrumpCard';",
      ].join('\n'),
      'features/chat/x.ts': "export { seatWho } from '../cards/model';",
    });
    expect(p).toHaveLength(4);
    expect(p[0]).toMatch(/^features\/decks\/FrameSheet\.tsx:1: imports features\/cards\/tarot\/TarotCard/);
    expect(p[2]).toMatch(/FrameSheet\.tsx:3: .*features\/cards\/faces\/TrumpCard/);
    expect(p[3]).toMatch(/^features\/chat\/x\.ts:1: /);
  });
});
