// The Sons tab's words: a length, a sound's facts, the total, a file's name as a sound's, what a page hears.
import { putMark, SILENCE, type Book, type Sound } from '@slopesque/book';
import { squareBook } from '@slopesque/book/fixtures';
import { describe, expect, it } from 'vitest';
import { isSoundFile, nameOfFile } from './import';
import { formatDuration, heardLine, soundColour, soundFacts, soundsTotal } from './model';
import { carriedBy } from './SoundDialogs';

const sound = (o: Partial<Sound>): Sound => ({
  id: '01JF0000000000000000000000',
  name: 'Forêt',
  assetId: 'a'.repeat(64),
  kind: 'ambiance',
  durationS: 102,
  bytes: 1_250_000,
  quality: 'normal',
  volume: 1,
  ...o,
});

describe('the words of the sounds', () => {
  it('a length, its facts, the total', () => {
    expect(formatDuration(102.4)).toBe('1:42');
    expect(formatDuration(3)).toBe('0:03');
    expect([0, 0.4, 0.5, 59.5, 3725.4, -3].map(formatDuration)).toEqual([
      '0:00',
      '0:00',
      '0:01',
      '1:00',
      '62:05',
      '0:00',
    ]);
    expect(soundFacts(sound({ quality: 'light' }))).toBe('1:42 · 1,2 Mo · légère');
    const plan = { ...squareBook().book.sound, sounds: [sound({}), sound({ id: '01JF0000000000000000000001' })] };
    expect(soundsTotal(plan)).toBe('2 sons · 2,4 Mo');
    expect(soundsTotal({ ...plan, sounds: [] })).toBe('Aucun son');
    expect(soundColour(plan, plan.sounds[0].id)).not.toBe(soundColour(plan, plan.sounds[1].id));
  });
  it('a file’s name as a sound’s, the files taken', () => {
    expect(nameOfFile('mouette-du_port.wav')).toBe('Mouette du port');
    expect(nameOfFile('.mp3')).toBe('Son');
    expect(isSoundFile(new File([], 'x.flac'))).toBe(true);
    expect(isSoundFile(new File([], 'x', { type: 'audio/ogg' }))).toBe(true);
    expect(isSoundFile(new File([], 'photo.png', { type: 'image/png' }))).toBe(false);
  });
  it('the confirmation of a deletion says how many pages carry it', () => {
    expect(carriedBy(0)).toBe('Il n’est posé sur aucune page.');
    expect(carriedBy(1)).toBe('Il est posé sur une page : il en sera retiré.');
    expect(carriedBy(3)).toBe('Il est posé sur 3 pages : il en sera retiré.');
  });
});

describe('what a page hears (heardLine)', () => {
  const b = squareBook().book;
  const forest = sound({});
  let plan = { ...b.sound, sounds: [forest] };
  plan = putMark(plan, b.pages[2].id, forest.id);
  plan = putMark(plan, b.pages[4].id, SILENCE);
  const book: Book = { ...b, sound: plan };
  it('nothing yet, where it starts, since which page, a silence', () => {
    expect(heardLine(book, 1)).toBe('Aucune ambiance encore');
    expect(heardLine(book, 2)).toBe('On entend : Forêt (commence ici)');
    expect(heardLine(book, 3)).toBe('On entend : Forêt (depuis la page 2)');
    expect(heardLine(book, 5)).toBe('On n’entend rien : Silence (depuis la page 4)');
  });
  it('the covers by their name', () => {
    const fromCover = { ...book, sound: putMark(plan, b.pages[0].id, forest.id) };
    expect(heardLine(fromCover, 1)).toBe('On entend : Forêt (depuis la couverture)');
  });
});
