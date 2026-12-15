// @vitest-environment happy-dom
// A file dragged over the studio (openspec add-book-app, book-app « Sons d'un livre »; spec F-079, F-175): over the
// page, an image shows the editor's « Dépose ton image » and becomes a layer; a sound shows the studio's « Dépose ton
// son », never the editor's, and opens the import window on the Sons tab; a book read only here takes no sound.
import { squareBook } from '@slopesque/book/fixtures';
import { cleanup, createEvent, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { FrameLayout } from '../../../design';
import { fakeKit } from '../../draw/editor/test/fake-engine';
import { resetLater } from '../memory';
import { MemoryBooks } from '../storage';
import { make } from '../storage/test-support';
import { READ_ONLY, Studio } from './Studio';

vi.mock('../preview', async importOriginal => ({
  ...(await importOriginal<typeof import('../preview')>()),
  BookPreview: () => null,
}));

const WIDE: FrameLayout = { width: 'wide', low: false };
let n = 0;

beforeEach(() => resetLater());
afterEach(() => cleanup());

async function show() {
  const b = squareBook();
  const store = MemoryBooks.open(`http://s|drop-${++n}`);
  await store.create(b);
  const r = render(<Studio store={store} id={b.book.id} onBack={() => {}} kit={() => fakeKit().kit} layout={WIDE} />);
  await waitFor(() => expect(r.container.querySelector('.mph-editor-pane .draw-stage')).toBeTruthy());
  const stage = r.container.querySelector<HTMLElement>('.draw-stage')!;
  const editorHint = () => r.container.querySelector('.draw-drop')!.classList.contains('is-drop');
  const studioHint = () => r.container.querySelector('.mph-studio-body')!.classList.contains('is-drop');
  return { stage, editorHint, studioHint };
}

function dragOver(el: Element, file: File) {
  const e = createEvent.dragOver(el, {
    dataTransfer: { types: ['Files'], items: [{ kind: 'file', type: file.type }], files: [file] },
  });
  fireEvent(el, e);
  return (e as DragEvent).dataTransfer?.dropEffect;
}
const drop = (el: Element, file: File) => fireEvent.drop(el, { dataTransfer: { types: ['Files'], files: [file] } });

const mp3 = () => new File([new Uint8Array(64)], 'mouette.mp3', { type: 'audio/mpeg' });

describe('a file dragged over the page', () => {
  it('a sound: the studio’s « Dépose ton son », not the editor’s image hint; dropped, the import window', async () => {
    const { stage, editorHint, studioHint } = await show();
    expect(dragOver(stage, mp3())).toBe('copy');
    expect(editorHint()).toBe(false);
    expect(studioHint()).toBe(true);
    expect(screen.getByText('Dépose ton son')).toBeTruthy();
    drop(stage, mp3());
    expect(studioHint()).toBe(false);
    await screen.findByRole('dialog');
    expect(screen.getByRole('tab', { name: 'Sons' }).getAttribute('aria-selected')).toBe('true');
  });

  it('an image: the editor’s « Dépose ton image », not the studio’s', async () => {
    const { stage, editorHint, studioHint } = await show();
    expect(dragOver(stage, new File(['x'], 'chat.png', { type: 'image/png' }))).toBe('copy');
    expect(editorHint()).toBe(true);
    expect(studioHint()).toBe(false);
  });

  it('a file neither takes: no hint, the drop refused', async () => {
    const { stage, editorHint, studioHint } = await show();
    expect(dragOver(stage, new File(['x'], 'notes.pdf', { type: 'application/pdf' }))).toBe('none');
    expect([editorHint(), studioHint()]).toEqual([false, false]);
  });
});

describe('a book read only here', () => {
  it('takes no sound: no hint, the drop refused, no window', async () => {
    const { made, locks } = await make('opfs');
    const b = squareBook();
    await made.store.create(b);
    await made.store.open(b.book.id);
    const { made: other } = await make('opfs', { scope: made.scope, opfs: made.opfs, locks });
    const { container } = render(
      <Studio store={other.store} id={b.book.id} onBack={() => {}} kit={() => fakeKit().kit} layout={WIDE} />,
    );
    await screen.findByText(READ_ONLY);
    const body = container.querySelector('.mph-studio-body')!;
    expect(dragOver(body, mp3())).not.toBe('copy');
    expect(body.classList.contains('is-drop')).toBe(false);
    drop(body, mp3());
    expect(screen.queryByRole('dialog')).toBeNull();
    made.store.close(b.book.id);
  });
});
