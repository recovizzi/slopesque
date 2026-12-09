import { Poll } from '@slopesque/engines';
import { describe, expect, test } from 'vitest';
import { canSend } from './compose/send';
import * as M from './model';

describe('the draft', () => {
  test('a row keeps its key when another is removed; the pictures stay with their choice', () => {
    let d = M.emptyDraft();
    d = M.addChoice(M.setChoice(M.setChoice(d, 0, 'Chien'), 1, 'Chat'));
    d = M.setPic(d, 2, { kind: 'sticker', src: 's.png', w: 10, h: 10, stickerId: 'st' });
    const [, k1, k2] = d.keys;
    d = M.removeChoice(d, 0);
    expect(d.choices).toEqual(['Chat', '']);
    expect(d.keys).toEqual([k1, k2]);
    expect(d.pics.map(p => p?.stickerId ?? null)).toEqual([null, 'st']);
  });
  test('kept on the device with `pics`, its pictures sent as `pictures`; a choice made of a picture alone counts', () => {
    expect(Object.keys(M.emptyDraft()).sort()).toEqual(['choices', 'keys', 'kind', 'pics', 'question']);
    const d = M.setPic(M.setQuestion(M.emptyDraft(), 'Lequel ?'), 0, {
      kind: 'image',
      src: 'a.webp',
      w: 1,
      h: 1,
      mediaId: 'm',
    });
    expect(canSend(M.setChoice(d, 1, 'Chat'))).toBe(true);
    expect(canSend(d)).toBe(false);
  });

  test('a picture arriving late goes to its row wherever it is now, or nowhere if the row was removed', () => {
    let d = M.addChoice(M.emptyDraft());
    const [k0, , k2] = d.keys;
    d = M.removeChoice(d, 0);
    const gif = { kind: 'gif' as const, src: 'https://x.test/g.gif', w: 1, h: 1 };
    expect(M.atRow(d, k0, (x, i) => M.setPic(x, i, gif))).toBe(d);
    expect(M.atRow(d, k2, (x, i) => M.setPic(x, i, gif)).pics).toEqual([null, gif]);
  });

  test('every row of every draft has its own key; 8 choices at most', () => {
    let d = M.emptyDraft('gradient');
    for (let i = 0; i < 10; i++) d = M.addChoice(d);
    expect(d.choices).toHaveLength(Poll.MAX_CHOICES);
    const keys = [...d.keys, ...M.emptyDraft().keys];
    expect(new Set(keys).size).toBe(keys.length);
  });

  test('sent: no choices for free answers; pictures for « Choix définis » only, as the server finds them', () => {
    const d = M.setPic(M.setQuestion(M.emptyDraft(), 'Ton animal ?'), 0, {
      kind: 'image',
      src: 'https://x.test/a.webp',
      w: 4,
      h: 3,
      mediaId: 'm1',
    });
    expect(M.draftBody(d)).toEqual({
      kind: 'choices',
      question: 'Ton animal ?',
      choices: ['', ''],
      pictures: [{ mediaId: 'm1', stickerId: undefined, gif: undefined }, null],
    });
    expect(M.draftBody(M.setKind(d, 'free'))).toMatchObject({ kind: 'free', choices: [], pictures: [] });
    expect(M.draftBody(M.setKind(d, 'gradient')).pictures).toEqual([]);
  });

  test('an emoji typed over the selection, the text cut at its maximum, the caret after it', () => {
    expect(M.insertAt('Chat noir', 5, 9, '🐈', 40)).toEqual({ text: 'Chat 🐈', caret: 7 });
    expect(M.insertAt('abc', 3, 3, 'de', 4)).toEqual({ text: 'abcd', caret: 5 });
  });
});

describe('the gradient drawing', () => {
  test('a point drawn, then read back by a click (M.fromSvg), is the same point', () => {
    for (const n of [2, 3, 4, 8]) {
      const pts: M.Point[] =
        n === 2
          ? [
              [0, 0],
              [0.25, 0],
              [1, 0],
            ]
          : [[0, 0], [0.2, -0.3], ...Poll.corners(n)];
      for (const p of pts) {
        const [x, y] = M.toSvg(n, p);
        const back = M.fromSvg(n, x, y)!;
        expect(back[0]).toBeCloseTo(p[0], 2);
        expect(back[1]).toBeCloseTo(p[1], 2);
      }
    }
    expect(M.fromSvg(3, ...M.toSvg(3, [0, 1.2]))).toBeNull(); // outside the triangle
  });

  test('the polygon and the names of its corners', () => {
    expect(M.polygonPoints(4).split(' ')).toEqual(['150.0,34.0', '214.0,98.0', '150.0,162.0', '86.0,98.0']);
    expect(M.labelPlaces(2)).toEqual([
      { x: 18, y: 46, anchor: 'start' },
      { x: 282, y: 46, anchor: 'end' },
    ]);
    expect(M.labelPlaces(4).map(l => l.anchor)).toEqual(['middle', 'start', 'middle', 'end']);
    const [top, , bottom] = M.labelPlaces(4);
    expect(top.y).toBeLessThan(34); // above the top corner
    expect(bottom.y).toBeGreaterThan(162 + 5); // below the bottom one
  });

  test('a proposition without a name, a long name cut', () => {
    expect(M.propositionName(['Mer', ''], 1)).toBe('Proposition 2');
    expect(M.short('Une très longue proposition')).toBe('Une très longue…');
    expect(M.short('Mer')).toBe('Mer');
  });
});

describe('the heatmap', () => {
  test('hottest (red, most opaque) at the answers, transparent far from them', () => {
    const { w, h, data } = M.heatPixels(2, [[0.75, 0]]);
    expect([w, h]).toEqual([200, 1]);
    const px = (i: number) => [...data.slice(i * 4, i * 4 + 4)];
    const [r, g, b, a] = px(150);
    expect([r, g, b]).toEqual(M.hslRgb(0, 0.72, 0.5).map(Math.round)); // the hue of the hottest
    expect(a).toBe(Math.round(0.9 * 255));
    expect(px(0)[3]).toBe(0);
  });

  test('a square of 100 × 100 over the polygon', () => {
    const { w, h, data } = M.heatPixels(3, [[0, 0]]);
    expect([w, h, data.length]).toEqual([100, 100, 40000]);
  });

  test('temperatures: blue for the coldest, red for the hottest, relative to the hottest', () => {
    expect(M.heatColor(0)).toBe('hsl(230 72% 48%)');
    expect(M.heatColor(1)).toBe('hsl(0 72% 48%)');
    expect(M.tempColor(60, [60, 30, 10])).toBe(M.heatColor(1));
    expect(M.tempColor(30, [60, 30, 10])).toBe(M.heatColor(0.5));
    expect(M.tempColor(0, [0, 0])).toBe(M.heatColor(0));
    expect(M.hslRgb(0, 1, 0.5).map(Math.round)).toEqual([255, 0, 0]);
  });
});

describe('times and counts', () => {
  test('the answer time (the time left: lib/time.ts)', () => {
    expect(M.fmtDuration(180)).toBe('3 min');
    expect(M.fmtDuration(10800)).toBe('3 h');
  });

  test('answers and shares', () => {
    expect([M.answers(0), M.answers(1), M.answers(3)]).toEqual(['0 réponse', '1 réponse', '3 réponses']);
    expect([M.percent(1, 3), M.percent(2, 3), M.percent(0, 0)]).toEqual([33, 67, 0]);
  });
});

describe('a poll of the chat (add-poll-app)', () => {
  test("a point said to the screen reader: the slider's two shares, the shape's nearest proposition", () => {
    expect(M.pointValue(['Mer', 'Montagne'], null)).toEqual({ now: 0, text: 'Aucun point placé' });
    expect(M.pointValue(['Mer', 'Montagne'], [0.5, 0])).toEqual({ now: 50, text: 'Mer 50 % · Montagne 50 %' });
    expect(M.pointValue(['N', 'E', 'S', 'O'], [1, 0])).toEqual({ now: 100, text: 'E : 100 %' });
    expect(M.pointValue(['N', '', 'S', 'O'], [0.9, 0]).text).toMatch(/^Proposition 2 : \d+ %$/);
  });
  test("a label's room: less on the shape's sides, 16 characters at most", () => {
    const rooms = M.labelPlaces(8).map(M.labelRoom);
    expect(rooms[0]).toBe(16); // the top one, centred
    expect(rooms[2]).toBe(11); // the right side's: from x 224 to the drawing's edge
    expect(M.labelPlaces(2).map(M.labelRoom)).toEqual([16, 16]);
  });
  test('the votes, the players online, the closing verdict', () => {
    expect([M.votes(1), M.votes(4)]).toEqual(['1 vote', '4 votes']);
    expect(M.expectedVoters(4, 2)).toBe(4);
    expect(M.expectedVoters(1, 3)).toBe(3);
    expect(M.onlineCount([{ presence: 'here' }, { presence: 'away' }, { presence: 'here' }])).toBe(2);
    expect(M.closedVerdict({ count: 3, min: 3, validated: true })).toEqual({
      ok: true,
      text: 'validé (minimum 3 atteint)',
    });
    expect(M.closedVerdict({ count: 2, min: 4, validated: false })).toEqual({
      ok: false,
      text: 'non validé : il a manqué des votes (2 sur 4)',
    });
  });
});

test('moveChoice: a row goes to its place with its picture and its key; out of range changes nothing', () => {
  const pic: M.DraftPic = { src: 'a.png', kind: 'image', w: 4, h: 3 };
  let d = M.addChoice(M.addChoice(M.emptyDraft()));
  d = { ...d, choices: ['A', 'B', 'C', ''], pics: [null, pic, null, null] };
  const keys = d.keys;
  const m = M.moveChoice(d, 1, 3);
  expect(m.choices).toEqual(['A', 'C', '', 'B']);
  expect(m.pics[3]).toBe(pic);
  expect(m.keys).toEqual([keys[0], keys[2], keys[3], keys[1]]);
  expect(M.moveChoice(d, 1, 1)).toBe(d);
  expect(M.moveChoice(d, 1, 9)).toBe(d);
});
