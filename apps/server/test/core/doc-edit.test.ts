// A document's edit opened, for a chat document and a proposition alike: the window, an opening still running, a late one.
import { describe, expect, it, vi } from 'vitest';
import { DOC_EDIT_WINDOW } from '@slopesque/shared';
import { editOpen, sameDoc } from '../../src/activities/richtext/doc-edit.js';
import { UserError } from '../../src/errors.js';

const doc = (ageMs: number) => ({ from: 'me', kind: 'doc' as const, at: Date.now() - ageMs });

describe('editOpen', () => {
  it('notes the opening within the edit window and gives the time until the save is accepted', async () => {
    const note = vi.fn(async () => undefined);
    const before = Date.now();
    const r = await editOpen(doc(1000), 'me', null, 'late', note);
    expect(note).toHaveBeenCalledOnce();
    expect(r.until).toBeGreaterThanOrEqual(before + DOC_EDIT_WINDOW);
    expect(r.until).toBeLessThanOrEqual(Date.now() + DOC_EDIT_WINDOW);
  });

  it('gives back an opening still running after the window, without noting a new one', async () => {
    const note = vi.fn(async () => undefined);
    const opened = new Date(Date.now() - 60_000);
    const r = await editOpen(doc(10 * 3_600_000), 'me', opened, 'late', note);
    expect(r).toEqual({ until: opened.getTime() + DOC_EDIT_WINDOW });
    expect(note).not.toHaveBeenCalled();
  });

  it('refuses with its message after the window with no opening running, and to another player', async () => {
    const note = vi.fn(async () => undefined);
    await expect(editOpen(doc(10 * 3_600_000), 'me', null, 'Too late', note)).rejects.toEqual(
      new UserError('Too late'),
    );
    const old = new Date(Date.now() - 2 * DOC_EDIT_WINDOW);
    await expect(editOpen(doc(10 * 3_600_000), 'me', old, 'Too late', note)).rejects.toThrow('Too late');
    await expect(editOpen(doc(1000), 'you', null, 'Not yours', note)).rejects.toThrow('Not yours');
    expect(note).not.toHaveBeenCalled();
  });
});

describe('sameDoc', () => {
  const mention = { id: 'a', at: 0, len: 2 };
  it('is true for the same document and mentions, false when either changes', () => {
    expect(
      sameDoc({ doc: { a: 1 }, mentions: [mention] } as never, { doc: { a: 1 }, mentions: [mention] } as never),
    ).toBe(true);
    expect(sameDoc({ doc: { a: 2 } }, { doc: { a: 1 } })).toBe(false);
    expect(sameDoc({ doc: 1, mentions: [mention] } as never, { doc: 1 })).toBe(false);
  });
});
