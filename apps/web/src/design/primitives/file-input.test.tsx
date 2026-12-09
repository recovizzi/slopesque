// @vitest-environment happy-dom
// FileInput: a hidden file input.
import { expect, test } from 'vitest';
import { FileInput } from '..';
import { outline } from '../../testing/outline';

test('a hidden file input', () => {
  expect(outline(<FileInput accept="image/*" onFiles={() => undefined} />)).toEqual({
    tag: 'input',
    attrs: { type: 'file', hidden: '', accept: 'image/*' },
  });
});
