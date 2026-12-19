// @vitest-environment happy-dom
// The book's QR code in the share block (book-publish « Télécharger et copier le QR code »): « Télécharger le QR code »
// offers PNG, JPG, SVG; each saves a file named after the book, exactly the code shown (the SVG read back; a picture
// drawn in whole pixels on its white ground, read back from the canvas's draws: happy-dom has no OffscreenCanvas, so a
// recording one stands in — the real files' bytes are the e2e step's); the code's own menu on a right click and on
// Shift+F10 (Escape: the focus back on the code), « Copier l’image » putting a PNG in the clipboard, said; refused or
// impossible, said with the download proposed.
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { useStore } from '../../../app/store';
import { loadQr, QR_MARGIN, qrModules } from '../../../lib/qr';
import { qrRaster } from '../../../lib/qr-file';
import { QR_DOWNLOAD, QR_LABEL } from './QrShare';
import { ShareLink } from './Share';
import { QR_WORDS } from './words';

vi.mock('../../../app/net', () => import('../../../testing/net').then(m => m.fakeNet));

const URL_SHOWN = 'https://livres.exemple.org/pipo-le-nuage/';
const toasts = () => useStore.getState().toasts.map(({ message, tone }) => ({ message, tone }));

/** A canvas that records what is drawn on it and gives a blob of the type asked. */
class RecordingCanvas {
  static made: RecordingCanvas[] = [];
  fills: { style: string; x: number; y: number; w: number; h: number }[] = [];
  asked: ImageEncodeOptions | undefined;
  smoothing = true;
  constructor(
    public width: number,
    public height: number,
  ) {
    RecordingCanvas.made.push(this);
  }
  getContext() {
    const { fills } = this,
      smoothing = (on: boolean) => (this.smoothing = on);
    return {
      fillStyle: '',
      set imageSmoothingEnabled(on: boolean) {
        smoothing(on);
      },
      fillRect(x: number, y: number, w: number, h: number) {
        fills.push({ style: this.fillStyle, x, y, w, h });
      },
    };
  }
  convertToBlob(o?: ImageEncodeOptions) {
    this.asked = o;
    return Promise.resolve(new Blob([`picture ${this.width}`], { type: o?.type ?? 'image/png' }));
  }
}

/** The browser's clipboard: `write` only. */
const clipboard = (write: () => Promise<void>) =>
  Object.defineProperty(navigator, 'clipboard', { value: { write }, configurable: true });

/** What the hidden link saved: the file's name and blob. */
let saved: { name: string; blob: Blob }[] = [];
let blobs = new Map<string, Blob>();

beforeAll(() => loadQr());
beforeEach(() => {
  RecordingCanvas.made = [];
  saved = [];
  blobs = new Map();
  vi.stubGlobal('OffscreenCanvas', RecordingCanvas);
  vi.spyOn(URL, 'createObjectURL').mockImplementation(b => {
    const href = `blob:qr-${blobs.size}`;
    blobs.set(href, b as Blob);
    return href;
  });
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
    saved.push({ name: this.download, blob: blobs.get(this.href)! });
  });
  useStore.setState({ toasts: [], room: null });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

/** The share block, the code's colours as qr-code.css gives them. */
function share() {
  const r = render(
    <>
      <style>{'.qr-ground { fill: rgb(255, 255, 255) } .qr-dark { fill: rgb(0, 0, 0) }'}</style>
      <ShareLink url={URL_SHOWN} bookId="b" slug="pipo-le-nuage" />
    </>,
  );
  const code = screen.getByRole('img', { name: QR_LABEL });
  return { ...r, code, holder: code.parentElement! };
}

/** The grid the canvas's dark fills draw back, in modules (the margin taken off). */
function drawnGrid(c: RecordingCanvas, n: number) {
  const { scale } = qrRaster(n);
  const grid = Array.from({ length: n }, () => Array<boolean>(n).fill(false));
  for (const f of c.fills.slice(1)) {
    expect(f.h).toBe(scale);
    expect([f.x % scale, f.y % scale, f.w % scale]).toEqual([0, 0, 0]);
    for (let i = 0; i < f.w / scale; i++) grid[f.y / scale - QR_MARGIN][f.x / scale - QR_MARGIN + i] = true;
  }
  return grid;
}

async function download(label: string) {
  await userEvent.click(screen.getByRole('button', { name: QR_DOWNLOAD }));
  await userEvent.click(within(screen.getByRole('menu', { name: QR_DOWNLOAD })).getByRole('menuitem', { name: label }));
  await waitFor(() => expect(saved.length).toBeGreaterThan(0));
  return saved.pop()!;
}

describe('« Télécharger le QR code »', () => {
  it('comes after the three actions and offers PNG, JPG and SVG', async () => {
    share();
    const buttons = screen.getAllByRole('button').map(b => b.textContent);
    expect(buttons.slice(-2)).toEqual(['Envoyer le lien dans le chat', QR_DOWNLOAD]);
    await userEvent.click(screen.getByRole('button', { name: QR_DOWNLOAD }));
    const items = within(screen.getByRole('menu', { name: QR_DOWNLOAD })).getAllByRole('menuitem');
    expect(items.map(i => i.textContent)).toEqual(['PNG', 'JPG', 'SVG (sans perte)']);
  });

  it('PNG and JPG: the code shown in whole pixels, at least 1024 px, on its white ground; named after the book', async () => {
    share();
    const modules = qrModules(URL_SHOWN, 'M')!;
    const { px } = qrRaster(modules.length);
    for (const [label, type, ext] of [
      ['PNG', 'image/png', 'png'],
      ['JPG', 'image/jpeg', 'jpg'],
    ] as const) {
      const file = await download(label);
      expect([file.name, file.blob.type]).toEqual([`pipo-le-nuage-qr.${ext}`, type]);
      const c = RecordingCanvas.made.pop()!;
      expect([c.width, c.height, c.smoothing, c.asked?.type]).toEqual([px, px, false, type]);
      expect(c.fills[0]).toEqual({ style: 'rgb(255, 255, 255)', x: 0, y: 0, w: px, h: px });
      expect(new Set(c.fills.slice(1).map(f => f.style))).toEqual(new Set(['rgb(0, 0, 0)']));
      expect(drawnGrid(c, modules.length)).toEqual(modules);
    }
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('SVG: one path whose modules are the code shown, the colours written in it', async () => {
    share();
    const file = await download('SVG (sans perte)');
    expect([file.name, file.blob.type]).toEqual(['pipo-le-nuage-qr.svg', 'image/svg+xml']);
    const doc = new DOMParser().parseFromString(await file.blob.text(), 'image/svg+xml');
    const path = doc.querySelector('path')!;
    expect([doc.querySelector('rect')?.getAttribute('fill'), path.getAttribute('fill')]).toEqual([
      'rgb(255, 255, 255)',
      'rgb(0, 0, 0)',
    ]);
    const modules = qrModules(URL_SHOWN, 'M')!;
    const grid = Array.from({ length: modules.length }, () => Array<boolean>(modules.length).fill(false));
    for (const [, x, y, w] of path.getAttribute('d')!.matchAll(/M(\d+) (\d+)h(\d+)/g))
      for (let i = 0; i < Number(w); i++) grid[Number(y)][Number(x) + i] = true;
    expect(grid).toEqual(modules);
  });
});

describe("the code's own menu", () => {
  const menu = () => screen.queryByRole('menu', { name: QR_LABEL });

  it('opens on a right click (not the browser’s): « Copier l’image », a line, the three downloads', () => {
    const { code } = share();
    expect(fireEvent.contextMenu(code, { clientX: 40, clientY: 40 })).toBe(false);
    const groups = within(menu()!).getAllByRole('group');
    expect(
      groups.map(g =>
        within(g)
          .getAllByRole('menuitem')
          .map(i => i.textContent),
      ),
    ).toEqual([['Copier l’image'], ['PNG', 'JPG', 'SVG (sans perte)']]);
  });

  it('Shift+F10 on the focused code opens it under the code; Escape closes it, the focus back on the code', async () => {
    const { holder } = share();
    expect(holder.tabIndex).toBe(0);
    act(() => holder.focus());
    await userEvent.keyboard('{Shift>}{F10}{/Shift}');
    expect(menu()).not.toBeNull();
    await userEvent.keyboard('{Escape}');
    expect(menu()).toBeNull();
    expect(document.activeElement).toBe(holder);
  });

  it('a download from it saves the file', async () => {
    const { code } = share();
    fireEvent.contextMenu(code, { clientX: 40, clientY: 40 });
    await userEvent.click(within(menu()!).getByRole('menuitem', { name: 'SVG (sans perte)' }));
    await waitFor(() => expect(saved.map(s => s.name)).toEqual(['pipo-le-nuage-qr.svg']));
    expect(menu()).toBeNull();
  });

  it('« Copier l’image »: a PNG of the code in the clipboard, asked at once; « QR code copié »', async () => {
    const items: Record<string, Promise<Blob>>[] = [];
    vi.stubGlobal(
      'ClipboardItem',
      class {
        constructor(data: Record<string, Promise<Blob>>) {
          items.push(data);
        }
      },
    );
    const write = vi.fn(() => Promise.resolve());
    clipboard(write);
    const { code } = share();
    fireEvent.contextMenu(code, { clientX: 40, clientY: 40 });
    await userEvent.click(within(menu()!).getByRole('menuitem', { name: 'Copier l’image' }));
    expect(write).toHaveBeenCalledTimes(1);
    expect(Object.keys(items[0])).toEqual(['image/png']);
    expect((await items[0]['image/png']).type).toBe('image/png');
    expect(RecordingCanvas.made[0]?.width).toBe(qrRaster(qrModules(URL_SHOWN, 'M')!.length).px);
    await waitFor(() => expect(toasts()).toEqual([{ message: QR_WORDS.copied, tone: 'ok' }]));
    expect(saved).toEqual([]);
  });

  it('refused by the browser, or a browser that cannot copy a picture: said, the download proposed', async () => {
    vi.stubGlobal('ClipboardItem', class {});
    const write = vi.fn(() => Promise.reject(new DOMException('denied', 'NotAllowedError')));
    clipboard(write);
    const { code } = share();
    fireEvent.contextMenu(code, { clientX: 40, clientY: 40 });
    await userEvent.click(within(menu()!).getByRole('menuitem', { name: 'Copier l’image' }));
    await waitFor(() => expect(toasts()).toEqual([{ message: QR_WORDS.refused, tone: 'danger' }]));
    expect(QR_WORDS.refused).toMatch(/télécharge le QR code plutôt/);

    useStore.setState({ toasts: [] });
    vi.stubGlobal('ClipboardItem', undefined);
    fireEvent.contextMenu(code, { clientX: 40, clientY: 40 });
    await userEvent.click(within(menu()!).getByRole('menuitem', { name: 'Copier l’image' }));
    await waitFor(() => expect(toasts()).toEqual([{ message: QR_WORDS.noCopy, tone: 'danger' }]));
    expect(QR_WORDS.noCopy).toMatch(/télécharge le QR code plutôt/);
    expect(write).toHaveBeenCalledTimes(1);
  });
});
