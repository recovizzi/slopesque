import { describe, expect, it } from 'vitest';
import { literalsOf, renameEmojiIn, withLiterals } from './emoji-rename.js';

describe('renameEmojiIn', () => {
  it('rewrites every :from: as the chat reads it, nothing else', () => {
    expect(renameEmojiIn('enfin :ouf: :ouf: :oufs: ouf', 'ouf', 'pfiou', [])).toEqual({
      text: 'enfin :pfiou: :pfiou: :oufs: ouf',
      ranges: [],
    });
    // read left to right as the display does: in « :gg:ouf: » the name is gg, then « ouf: » is text
    expect(renameEmojiIn(':gg:ouf:', 'ouf', 'pfiou', [])).toBeNull();
    expect(renameEmojiIn('rien', 'ouf', 'pfiou', [])).toBeNull();
    expect(renameEmojiIn(':ouf:', 'ouf', 'ouf', [])).toBeNull();
  });

  it('moves the ranges after each rewritten name, and never rewrites inside one', () => {
    const text = ':ouf: @Léa :ouf: a renommé :ouf:';
    const mention = { id: 'lea', at: 6, len: 4 },
      literal = { at: 27, len: 5 };
    const r = renameEmojiIn(text, 'ouf', 'pfiou', [mention, literal])!;
    expect(r.text).toBe(':pfiou: @Léa :pfiou: a renommé :ouf:');
    expect(r.ranges).toEqual([
      { id: 'lea', at: 8, len: 4 },
      { at: 31, len: 5 },
    ]);
    expect(r.text.slice(r.ranges[0]!.at, r.ranges[0]!.at + 4)).toBe('@Léa');
    expect(r.text.slice(r.ranges[1]!.at, r.ranges[1]!.at + 5)).toBe(':ouf:');
  });

  it('a shorter name moves the ranges back', () => {
    const r = renameEmojiIn(':pfiou: @Tom', 'pfiou', 'ok', [{ id: 't', at: 8, len: 4 }])!;
    expect(r).toEqual({ text: ':ok: @Tom', ranges: [{ id: 't', at: 5, len: 4 }] });
  });
});

describe('literal names', () => {
  it('an announcement built with its literal ranges', () => {
    const a = withLiterals(['Léa a renommé ', { literal: ':ouf:' }, ' en ', { literal: ':pfiou:' }]);
    expect(a.text).toBe('Léa a renommé :ouf: en :pfiou:');
    expect(a.literal.map(r => a.text.slice(r.at, r.at + r.len))).toEqual([':ouf:', ':pfiou:']);
  });

  it('literalsOf keeps the well-formed ranges only, in order', () => {
    expect(literalsOf(null)).toEqual([]);
    expect(literalsOf({ literal: 'x' })).toEqual([]);
    expect(
      literalsOf({
        literal: [{ at: 9, len: 2 }, { at: 1, len: 3, extra: 1 }, { at: -1, len: 2 }, { at: 2, len: 0 }, null],
      }),
    ).toEqual([
      { at: 1, len: 3 },
      { at: 9, len: 2 },
    ]);
  });
});
