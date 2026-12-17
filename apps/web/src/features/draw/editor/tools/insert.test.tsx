// @vitest-environment happy-dom
// « Insérer » (openspec add-book-app, « Insérer »): a tool of the profile — the Dessin's and a book page's —; its
// options offer an image (a file: centred, covering the canvas, ratio kept) and the host's pickers (a sticker, an
// emoji: centred, a third of the canvas's shorter side), each a new image layer, chosen; a file refused, a picture
// picked that can't be read, said.
import { emptyDocument, FULL_PROFILE, type DrawDocument, type EditorProfile } from '@slopesque/draw';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { InsertPickerProps, InsertPlugin } from '../host';
import { toolsFor } from './registry';

const compress = vi.hoisted(() => vi.fn());
vi.mock('../../../../lib/keep-picture', async original => ({
  ...(await original<typeof import('../../../../lib/keep-picture')>()),
  // no canvas here: the picture kept as it is, 400 × 400
  compressPicture: compress.mockImplementation(async (blob: Blob) => ({
    id: 'c'.repeat(64),
    blob,
    asset: { mime: 'image/webp', w: 400, h: 400, bytes: blob.size },
  })),
}));
const fake = vi.hoisted(() => ({ current: null as ReturnType<typeof import('../test/fake-engine').fakeKit> | null }));
vi.mock('../fabric', () => ({ createFabric: () => fake.current!.kit }));
const { fakeKit } = await import('../test/fake-engine');
const { DrawEditor } = await import('../DrawEditor');

const PNG = () =>
  new File([new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, ...Array(40).fill(0)])], 'photo.png', {
    type: 'image/png',
  });
const WITHOUT_INSERT: EditorProfile = { ...FULL_PROFILE, tools: FULL_PROFILE.tools.filter(t => t !== 'insert') };

/** The host's picker: a button that gives a picture, one whose picture can't be read. */
function Picker({ kind, onPick }: InsertPickerProps) {
  return (
    <>
      <button type="button" onClick={() => onPick(PNG())}>
        Prendre un {kind}
      </button>
      <button type="button" onClick={() => onPick(null)}>
        Un {kind} illisible
      </button>
    </>
  );
}
const PICKERS: InsertPlugin = { kinds: ['sticker', 'emoji'], Picker };

function mount(o: { profile?: EditorProfile; insert?: InsertPlugin } = {}) {
  fake.current = fakeKit();
  const onChange = vi.fn<(doc: DrawDocument) => void>();
  const onMessage = vi.fn();
  render(
    <DrawEditor
      profile={o.profile ?? FULL_PROFILE}
      document={emptyDocument({ format: 'wide', background: null, animated: false }, FULL_PROFILE)}
      blobs={new Map()}
      onChange={onChange}
      onMessage={onMessage}
      {...(o.insert && { insert: o.insert })}
    />,
  );
  const last = () => onChange.mock.calls.at(-1)![0];
  return { onChange, onMessage, last };
}

const options = () => within(screen.getByRole('group', { name: 'Réglages : Insérer' }));

beforeEach(() => void vi.spyOn(console, 'warn').mockImplementation(() => {})); // no FontFace in happy-dom
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  compress.mockClear();
});

describe('« Insérer »', () => {
  test('a tool of the profile: the Dessin’s has it, one without it shows none', () => {
    expect(toolsFor(FULL_PROFILE).find(t => t.id === 'insert')).toMatchObject({ label: 'Insérer', group: 'main' });
    mount({ profile: WITHOUT_INSERT });
    expect(screen.queryByRole('button', { name: /^Insérer/ })).toBeNull();
  });

  test('an image: centred, covering the canvas, its ratio kept, chosen', async () => {
    const { last } = mount({ insert: PICKERS });
    await userEvent.click(screen.getByRole('button', { name: /^Insérer/ }));
    expect(options().getByRole('button', { name: 'Image' })).toBeTruthy();
    await userEvent.upload(screen.getByLabelText('Image à insérer'), PNG());
    await waitFor(() => expect(last().layers).toHaveLength(1));
    // 400 × 400 in 1280 × 720: covered by its width
    expect(last().layers[0]).toMatchObject({ kind: 'image', t: { x: 640, y: 360, scaleX: 3.2, scaleY: 3.2 } });
    expect(fake.current!.engines.at(-1)!.selected).toEqual([last().layers[0]!.id]);
  });

  test('a sticker, an emoji: the host’s picker, centred, a third of the shorter side', async () => {
    const { last } = mount({ insert: PICKERS });
    await userEvent.click(screen.getByRole('button', { name: /^Insérer/ }));
    const sticker = options().getByRole('button', { name: 'Sticker' });
    await userEvent.click(sticker);
    expect(sticker.getAttribute('aria-expanded')).toBe('true');
    await userEvent.click(screen.getByRole('button', { name: 'Prendre un sticker' }));
    await waitFor(() => expect(last().layers).toHaveLength(1));
    expect(last().layers[0]!.t).toMatchObject({ x: 640, y: 360, scaleX: 0.6, scaleY: 0.6 }); // 720 / 3 / 400
    expect(screen.queryByRole('button', { name: 'Prendre un sticker' })).toBeNull();
    await userEvent.click(options().getByRole('button', { name: 'Emoji' }));
    await userEvent.click(screen.getByRole('button', { name: 'Prendre un emoji' }));
    await waitFor(() => expect(last().layers).toHaveLength(2));
  });

  test('a picture picked that can’t be read: said, no layer, the window closed', async () => {
    const { onChange, onMessage } = mount({ insert: PICKERS });
    await userEvent.click(screen.getByRole('button', { name: /^Insérer/ }));
    await userEvent.click(options().getByRole('button', { name: 'Emoji' }));
    await userEvent.click(screen.getByRole('button', { name: 'Un emoji illisible' }));
    expect(onMessage).toHaveBeenCalledWith({ text: 'Cette image ne se lit pas.', error: true });
    expect(screen.queryByRole('button', { name: 'Un emoji illisible' })).toBeNull();
    expect(onChange).not.toHaveBeenCalled();
  });

  test('without the host’s pickers, the image only; a file that is no image, said', async () => {
    const { onMessage } = mount();
    await userEvent.click(screen.getByRole('button', { name: /^Insérer/ }));
    expect(
      options()
        .getAllByRole('button')
        .map(b => b.textContent),
    ).toEqual(['Image']);
    await userEvent.upload(screen.getByLabelText('Image à insérer'), new File(['bonjour'], 'a.txt'), {
      applyAccept: false,
    });
    await waitFor(() =>
      expect(onMessage).toHaveBeenCalledWith({ text: 'Ce fichier n’est pas une image.', error: true }),
    );
  });
});
