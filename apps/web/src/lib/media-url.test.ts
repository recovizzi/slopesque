import { expect, test } from 'vitest';
import { downloadUrl, mediaRoute } from './media-url';

test('the server’s download of our picture; a provider’s address has none', () => {
  expect(downloadUrl('https://s.test/media/abc', 'png')).toBe('https://s.test/media/abc/download?as=png');
  expect(downloadUrl('https://s.test/media/abc.webp', 'webp')).toBe('https://s.test/media/abc/download?as=webp');
  expect(downloadUrl('https://media.giphy.com/x.gif', 'gif')).toBeNull();
});

test('our picture’s routes: its large version, none for an address that is not ours', () => {
  expect(mediaRoute('https://s.test/media/abc.webp', 'full')).toBe('https://s.test/media/abc/full');
  expect(mediaRoute('blob:http://x/1', 'full')).toBeNull();
});
