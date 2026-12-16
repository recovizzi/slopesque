// @vitest-environment happy-dom
// « Insérer » on a book's page (openspec add-book-app, « Insérer »): the room's stickers (« Gérer » opens the Stickers
// et emoji app; none: said how to add some), the emoji window; what is picked given as a file — a sticker's picture or
// a custom emoji's read from its address, any other emoji drawn —, the window closed at once; a picture that can't be
// read said. And an emoji drawn: its glyph's box centred on the square, as large as it holds.
import { squareBook } from '@slopesque/book/fixtures';
import type { StickerView } from '@slopesque/shared';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useStore } from '../../../app/store';
import { roomState } from '../../../testing/room';
import type { InsertKind } from '../../draw/editor';
import { EMOJI_SIDE } from './emoji-picture';
import { PT_PX, PageTextProvider, type PageText } from './text';

const fetched = vi.hoisted(() => vi.fn<(url: string) => Promise<Blob | null>>());
vi.mock('../../../lib/fetch-blob', () => ({ fetchBlob: fetched }));
const opened = vi.hoisted(() => vi.fn());
vi.mock('../../stickers/open', () => ({ openLibrary: opened }));
vi.mock('../../pickers', () => ({
  // the emoji window: a unicode emoji and a custom one
  EmojiPicker: ({ onPick, onClose }: { onPick(e: string): void; onClose(): void }) => (
    <div role="dialog" aria-label="Emoji">
      <button type="button" onClick={() => (onPick('😀'), onClose())}>
        Sourire
      </button>
      <button type="button" onClick={() => (onPick(':chat:'), onClose())}>
        Chat
      </button>
    </div>
  ),
}));
const drawn = vi.hoisted(() => vi.fn());
vi.mock('./emoji-picture', async original => ({
  ...(await original<typeof import('./emoji-picture')>()),
  emojiPicture: drawn,
}));
const { BOOK_INSERT } = await import('./insert');
const real = await vi.importActual<typeof import('./emoji-picture')>('./emoji-picture');

const sticker = (id: string): StickerView => ({
  id,
  src: `https://slopesque.test/media/${id}`,
  w: 128,
  h: 128,
  bytes: 1000,
  animated: false,
  by: null,
  at: 0,
  updatedBy: null,
  updatedAt: null,
});

function open(kind: InsertKind, say = vi.fn()) {
  const b = squareBook();
  const env: PageText = {
    book: b.book,
    look: { font: { kind: 'builtin', key: 'andika' }, size: 18, color: '#222222', leading: 1.3, ptPx: PT_PX },
    bookFonts: [],
    palette: [],
    fonts: [],
    picture: () => null,
    keep: () => Promise.reject(new Error('none')),
    history: () => {},
    say,
  };
  const anchor = document.body.appendChild(document.createElement('button'));
  const onPick = vi.fn(),
    onClose = vi.fn();
  const { Picker } = BOOK_INSERT;
  render(
    <PageTextProvider value={env}>
      <Picker kind={kind} anchor={anchor} onPick={onPick} onClose={onClose} />
    </PageTextProvider>,
  );
  return { onPick, onClose, say };
}

afterEach(() => {
  cleanup();
  document.body.replaceChildren();
  useStore.setState({ room: null });
  vi.clearAllMocks();
});

describe('« Insérer » on a page', () => {
  it('offers a sticker and an emoji, in that order', () => {
    expect(BOOK_INSERT.kinds).toEqual(['sticker', 'emoji']);
  });

  it('a sticker of the room: its picture read from its address, the window closed', async () => {
    useStore.setState({ room: roomState({ stickers: [sticker('s1'), sticker('s2')] }) });
    const picture = new Blob(['png'], { type: 'image/png' });
    fetched.mockResolvedValue(picture);
    const { onPick, onClose } = open('sticker');
    expect(screen.getByText('Stickers du salon')).toBeTruthy();
    await userEvent.click(screen.getAllByRole('button', { name: 'Sticker' })[1]!);
    expect(onClose).toHaveBeenCalled();
    await waitFor(() => expect(onPick).toHaveBeenCalledWith(picture));
    expect(fetched).toHaveBeenCalledWith('https://slopesque.test/media/s2');
  });

  it('no sticker: how to add some; « Gérer » opens the Stickers et emoji app', async () => {
    useStore.setState({ room: roomState() });
    const { onClose } = open('sticker');
    expect(screen.getByText(/Aucun sticker pour l’instant/)).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Gérer' }));
    expect(opened).toHaveBeenCalledWith('stickers');
    expect(onClose).toHaveBeenCalled();
  });

  it('a sticker that can’t be read: said, nothing given', async () => {
    useStore.setState({ room: roomState({ stickers: [sticker('s1')] }) });
    fetched.mockResolvedValue(null);
    const { onPick, say } = open('sticker');
    await userEvent.click(screen.getByRole('button', { name: 'Sticker' }));
    await waitFor(() => expect(say).toHaveBeenCalledWith('Cette image ne se lit pas.'));
    expect(onPick).not.toHaveBeenCalled();
  });

  it('an emoji: drawn; a custom emoji of the room: its picture read', async () => {
    const custom = { ...sticker('e1'), name: 'chat', url: 'https://slopesque.test/media/e1' };
    useStore.setState({ room: roomState({ emoji: [custom] }) });
    const glyph = new Blob(['g'], { type: 'image/png' }),
      cat = new Blob(['c'], { type: 'image/png' });
    drawn.mockResolvedValue(glyph);
    fetched.mockResolvedValue(cat);
    const { onPick } = open('emoji');
    await userEvent.click(screen.getByRole('button', { name: 'Sourire' }));
    await waitFor(() => expect(onPick).toHaveBeenLastCalledWith(glyph));
    expect(drawn).toHaveBeenCalledWith('😀');
    await userEvent.click(screen.getByRole('button', { name: 'Chat' }));
    await waitFor(() => expect(onPick).toHaveBeenLastCalledWith(cat));
    expect(fetched).toHaveBeenCalledWith('https://slopesque.test/media/e1');
  });
});

describe('an emoji drawn', () => {
  it('its glyph’s box centred on the square, as large as it holds with a thin margin, kept as a PNG', async () => {
    const calls: { font: string; at?: [number, number] }[] = [];
    class Canvas {
      constructor(
        readonly width: number,
        readonly height: number,
      ) {}
      getContext() {
        const ctx = {
          font: '',
          textAlign: '',
          textBaseline: '',
          // at the picture's side: a glyph 400 wide, 300 high, drawn 20 px left of its point, 250 above its baseline
          measureText: () => ({
            actualBoundingBoxLeft: 20,
            actualBoundingBoxRight: 380,
            actualBoundingBoxAscent: 250,
            actualBoundingBoxDescent: 50,
          }),
          fillText: (_t: string, x: number, y: number) => calls.push({ font: ctx.font, at: [x, y] }),
        };
        return ctx;
      }
      convertToBlob = (o: { type: string }) => Promise.resolve(new Blob(['png'], { type: o.type }));
    }
    vi.stubGlobal('OffscreenCanvas', Canvas);
    try {
      const png = await real.emojiPicture('🦊');
      expect(png?.type).toBe('image/png');
      const k = (EMOJI_SIDE * 0.94) / 400;
      expect(calls[0]!.font.startsWith(`${EMOJI_SIDE * k}px `)).toBe(true);
      const [x, y] = calls[0]!.at!;
      expect(x).toBeCloseTo((EMOJI_SIDE - 400 * k) / 2 + 20 * k);
      expect(y).toBeCloseTo((EMOJI_SIDE - 300 * k) / 2 + 250 * k);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('none where the browser has no canvas off the page', async () => {
    vi.stubGlobal('OffscreenCanvas', undefined);
    try {
      expect(await real.emojiPicture('🦊')).toBeNull();
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
