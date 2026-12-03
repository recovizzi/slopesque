// @vitest-environment happy-dom
// The pieces the Stickers et emoji app added to the library (openspec add-stickers-app): a window's buttons one under
// the other when they don't hold on a row (ui-library, « Boutons d'une fenêtre empilés à l'étroit »), measured as a
// row; an ImageGrid's captions, its « GIF » badge, its texts per item; a MenuItem of a set, ticked.
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { Button, ConfirmDialog, ImageGrid, Menu, MenuItem, ModalButtons } from '..';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('ModalButtons', () => {
  /** Each button as wide as its label (8 px a letter, 32 px of padding), the row `width` wide, a gap of 8 px. */
  let width = 0;
  const resized: (() => void)[] = [];
  beforeEach(() => {
    resized.length = 0;
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      return { width: (this.textContent ?? '').length * 8 + 32 } as DOMRect;
    });
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(() => width);
    vi.spyOn(window, 'getComputedStyle').mockReturnValue({ columnGap: '8px' } as CSSStyleDeclaration);
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(private readonly f: () => void) {
          resized.push(() => this.f());
        }
        observe() {}
        disconnect() {}
      },
    );
  });
  afterEach(() => vi.unstubAllGlobals());

  const row = () => document.querySelector('.modal-buttons')!;
  const buttons = (
    <ModalButtons>
      <Button variant="ghost">Annuler</Button>
      <Button variant="danger-fill">Supprimer pour tout le salon</Button>
    </ModalButtons>
  );

  test('on a row while they hold, one under the other once they no longer do, and back', () => {
    width = 400; // 88 + 8 + 256 = 352
    render(buttons);
    expect(row().classList.contains('is-stacked')).toBe(false);
    width = 300;
    resized.forEach(f => f());
    expect(row().classList.contains('is-stacked')).toBe(true);
    width = 360;
    resized.forEach(f => f());
    expect(row().classList.contains('is-stacked')).toBe(false);
  });

  test("a ConfirmDialog's buttons stack by themselves; « Annuler » stays first for the keyboard", () => {
    width = 280;
    render(
      <ConfirmDialog
        title="Supprimer ce sticker ?"
        confirm="Supprimer pour tout le salon"
        onConfirm={vi.fn()}
        onCancel={vi.fn()}
      >
        Il disparaîtra aussi des anciens messages.
      </ConfirmDialog>,
    );
    expect(row().classList.contains('is-stacked')).toBe(true);
    expect([...row().querySelectorAll('button')].map(b => b.textContent)).toEqual([
      'Annuler',
      'Supprimer pour tout le salon',
    ]);
  });
});

describe('ImageGrid', () => {
  const items = [
    { id: 'a', src: 'a.webp', animated: true },
    { id: 'b', src: 'b.webp', animated: false },
  ];
  test('a caption under each picture, the GIF badge on an animated one, its texts per item', async () => {
    const onPick = vi.fn();
    render(
      <ImageGrid
        items={items}
        alt={i => `:${i.id}:`}
        title={i => `Choisir ${i.id}`}
        caption={i => <b>{i.id}</b>}
        onPick={onPick}
      />,
    );
    expect(document.querySelector('.sticker-grid.has-caption')).toBeTruthy();
    expect([...document.querySelectorAll('.image-grid-caption')].map(c => c.textContent)).toEqual(['a', 'b']);
    expect(document.querySelectorAll('.image-grid-badge')).toHaveLength(1);
    expect(screen.getByAltText(':b:')).toBeTruthy();
    await userEvent.click(screen.getByTitle('Choisir b'));
    expect(onPick).toHaveBeenCalledWith(items[1]);
  });
});

describe('MenuItem checked', () => {
  test('a choice of a set: menuitemradio, the chosen one ticked, the arrows go through them', async () => {
    const onClick = vi.fn();
    render(
      <Menu label="Trier">
        <MenuItem checked onClick={onClick}>
          Plus récents d’abord
        </MenuItem>
        <MenuItem checked={false} onClick={onClick}>
          GIF d’abord
        </MenuItem>
      </Menu>,
    );
    const [first, second] = screen.getAllByRole('menuitemradio');
    expect(first!.getAttribute('aria-checked')).toBe('true');
    expect(second!.getAttribute('aria-checked')).toBe('false');
    expect(first!.querySelector('.menu-check')).toBeTruthy();
    expect(second!.querySelector('.menu-check')).toBeNull();
    first!.focus();
    await userEvent.keyboard('{ArrowDown}');
    expect(document.activeElement).toBe(second);
    await userEvent.click(second!);
    expect(onClick).toHaveBeenCalledTimes(1);
  });
});
