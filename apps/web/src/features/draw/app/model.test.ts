// Dessin's words and small computations (model.ts): a card's lines, the home's count, the formats' notes and the size
// line of the creation window (an animation capped to 800 px), new names, a download's name, the preview's geometry.
import { ANIM_LIMITS, MAX_SIDE } from '@slopesque/draw';
import { expect, test } from 'vitest';
import {
  cleanName,
  copyName,
  countLine,
  deletion,
  fileName,
  formatNote,
  layersLabel,
  openedAgo,
  preview,
  projectName,
  sizeLine,
  weight,
} from './model';
import { DAY_MS, type ProjectSummary } from './storage';

const NOW = Date.UTC(2026, 11, 4, 12);
const meta = (o: Partial<ProjectSummary> = {}): ProjectSummary => ({
  id: 'p',
  name: 'P',
  createdAt: NOW,
  openedAt: NOW,
  savedAt: NOW,
  bytes: 0,
  layers: 0,
  animated: false,
  thumb: null,
  fresh: false,
  ...o,
});

test('a card: opened ago, its layers, deleted in N days (soon under 7)', () => {
  expect(openedAgo(NOW - 10_000, NOW)).toBe('ouvert à l’instant');
  expect(openedAgo(NOW - 5 * 60_000, NOW)).toBe('ouvert il y a 5 min');
  expect(openedAgo(NOW - 2 * 3_600_000, NOW)).toBe('ouvert il y a 2 h');
  expect(openedAgo(NOW - 3 * DAY_MS, NOW)).toBe('ouvert il y a 3 j');
  expect([layersLabel(1), layersLabel(7)]).toEqual(['1 calque', '7 calques']);
  expect(deletion({ openedAt: NOW - 3 * DAY_MS }, NOW)).toEqual({ text: 'supprimé dans 27 j', soon: false });
  expect(deletion({ openedAt: NOW - 25 * DAY_MS }, NOW)).toEqual({ text: 'supprimé dans 5 j', soon: true });
  expect(deletion({ openedAt: NOW - 23 * DAY_MS }, NOW).soon).toBe(false); // 7 days left: not yet
  expect(deletion({ openedAt: NOW }, NOW).text).toBe('supprimé dans 30 j');
});

test('the home count: projects on 10, and the space they take (not said in memory)', () => {
  expect([weight(2048), weight(1.44 * 1024 * 1024), weight(18.3 * 1024 * 1024)]).toEqual(['2 Ko', '1,4 Mo', '18 Mo']);
  const two = [meta({ bytes: 1024 * 1024, thumb: new Blob([new Uint8Array(1024 * 1024)]) }), meta({ bytes: 0 })];
  expect(countLine(two, false)).toBe('2/10 · 2 Mo sur cet appareil');
  expect(countLine(two, true)).toBe('2/10');
  expect(countLine([], false)).toBe('0/10');
});

test('formats: their tiles, the size line, an animation capped to 800 px', () => {
  expect(formatNote('square', null, MAX_SIDE, null)).toBe('1024 × 1024');
  expect(formatNote('square', ANIM_LIMITS, MAX_SIDE, null)).toBe('800 × 800');
  expect(formatNote('wide', ANIM_LIMITS, MAX_SIDE, null)).toBe('800 × 450');
  expect(formatNote('emoji', ANIM_LIMITS, MAX_SIDE, null)).toBe('128 × 128');
  expect(formatNote('free', null, MAX_SIDE, null)).toBe('s’adapte, ≤ 2048');
  expect(formatNote('free', ANIM_LIMITS, MAX_SIDE, null)).toBe('s’adapte, ≤ 800');
  expect(formatNote('free', null, MAX_SIDE, { width: 640, height: 480 })).toBe('640 × 480');
  expect(sizeLine('free', { width: 1024, height: 768 }, null, MAX_SIDE)).toBe('1024 × 768 · s’agrandit jusqu’à 2048');
  expect(sizeLine('square', { width: 800, height: 800 }, ANIM_LIMITS, MAX_SIDE)).toBe(
    '800 × 800 · animation : 800 px au plus',
  );
});

test('names: from the picture, « Sans titre » numbered, copies, typed names, file names', () => {
  expect(projectName('gateau.webp', [])).toBe('gateau');
  expect(projectName(null, ['Sans titre'])).toBe('Sans titre 2');
  expect(projectName('  ', ['Sans titre', 'Sans titre 2'])).toBe('Sans titre 3');
  expect(copyName('Chat', ['Chat (copie)'])).toBe('Chat (copie) 2');
  expect(cleanName('  Bonne nuit  ')).toBe('Bonne nuit');
  expect(cleanName('   ')).toBeNull();
  expect(cleanName('x'.repeat(80))).toHaveLength(60);
  expect(fileName('Bonne nuit Inès', 'png')).toBe('Bonne nuit Inès.png');
  expect(fileName('a/b:c', 'webp')).toBe('a b c.webp');
  expect(fileName('???', 'png')).toBe('dessin.png');
});

test('the preview: the canvas in its box, the picture centred as large as it can be, turned', () => {
  expect(preview({ width: 1024, height: 768 }, 120, null)).toEqual({
    board: { width: 120, height: 90 },
    picture: null,
  });
  const p = preview({ width: 480, height: 640 }, 120, { width: 640, height: 480, rotation: 90 });
  expect(p.board).toEqual({ width: 90, height: 120 });
  expect(p.picture).toMatchObject({ width: 120, height: 90, rotation: 90 }); // turned, it fills the board
});
