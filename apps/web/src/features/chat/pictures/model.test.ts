import type { MessageView } from '@slopesque/shared';
import { describe, expect, test } from 'vitest';
import { pictureOf } from './model';

describe('the picture and its files', () => {
  const msg = (p: Partial<MessageView>) => ({ id: 1, media: null, preview: null, ...p }) as MessageView;
  const media = {
    kind: 'image',
    src: 'http://s/media/abc',
    full: null,
    animated: false,
    frames: 1,
    w: 800,
    h: 600,
    gif: null,
    removed: false,
  } as const;
  test('an image, a provider GIF, a preview card; not a sticker, nor what is gone', () => {
    expect(pictureOf(msg({ media }), 'media')).toEqual({
      src: media.src,
      large: media.src,
      size: { w: 800, h: 600 },
      provider: false,
      original: null,
      animated: false,
      frames: 1,
    });
    expect(pictureOf(msg({ media: { ...media, kind: 'gif', src: 'https://gif/x.gif' } }), 'media')?.provider).toBe(
      true,
    );
    expect(pictureOf(msg({ media: { ...media, kind: 'sticker' } }), 'media')).toBeNull();
    expect(pictureOf(msg({ media: { ...media, removed: true } }), 'media')).toBeNull();
    expect(pictureOf(msg({ media: { ...media, src: null } }), 'media')).toBeNull();
    expect(pictureOf(undefined, 'media')).toBeNull();
    const card = {
      kind: 'card',
      url: 'u',
      site: 's',
      title: 't',
      text: null,
      image: 'http://s/media/p',
      youtube: null,
    };
    expect(pictureOf(msg({ preview: card } as Partial<MessageView>), 'preview')?.large).toBe('http://s/media/p');
    expect(pictureOf(msg({ preview: { ...card, image: null } } as Partial<MessageView>), 'preview')).toBeNull();
  });
  test('the large version when the server gives one (MediaView.full)', () => {
    const full = { ...media, full: 'http://s/media/big' };
    expect(pictureOf(msg({ media: full }), 'media')?.large).toBe('http://s/media/big');
  });
  test('animated as the server says; a provider GIF: its standard GIF for the download', () => {
    expect(pictureOf(msg({ media: { ...media, animated: true } }), 'media')?.animated).toBe(true);
    const gif = {
      id: 'g',
      provider: 'GIPHY',
      url: 'https://g/x.webp',
      w: 1,
      h: 1,
      title: 't',
      original: 'https://g/x.gif',
    };
    const p = pictureOf(msg({ media: { ...media, kind: 'gif', src: gif.url, animated: true, gif } }), 'media')!;
    expect([p.provider, p.original, p.large]).toEqual([true, 'https://g/x.gif', 'https://g/x.webp']);
  });
});
