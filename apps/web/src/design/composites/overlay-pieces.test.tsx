// @vitest-environment happy-dom
// An overlay's pieces (openspec add-draw-app, ui-library): the Dessin's icons, the one control height (IconButton and
// Toolbar size="lg", Button tone="glass"), and the gliding indicator of Toolbar glide and Segmented tone="glass" — it
// rests under the pressed button, glides there (transform only) when it changes, jumps under reduced motion.
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { Button, Icon, IconButton, Segmented, Toolbar, type IconName } from '..';
import { DRAW_ICONS } from '../primitives/icons-draw';
import { ICONS } from '../primitives/icons';

afterEach(cleanup);

describe('the Dessin icons', () => {
  test('all of them in the registry, drawn in the text colour', () => {
    expect(Object.keys(DRAW_ICONS)).toHaveLength(57);
    for (const n of Object.keys(DRAW_ICONS)) expect(ICONS).toHaveProperty(n);
    const html = renderToStaticMarkup(<IconButton icon="eraser" label="Gomme" />);
    expect(html).toContain('stroke="currentColor"');
    expect(html).toContain('stroke-width="2"');
  });
  test('Icon draws one by its name', () => {
    expect(renderToStaticMarkup(<Icon name="penTool" />)).toContain('<circle cx="12" cy="13" r="1.5">');
  });
});

describe('one control height', () => {
  test('IconButton lg, Toolbar lg, Button tone="glass" (a ghost on the glass surface)', () => {
    expect(
      renderToStaticMarkup(<IconButton icon="info" label="Aide" size="lg" shape="round" tone="glass" />),
    ).toContain('class="icon-btn lg round glass"');
    expect(
      renderToStaticMarkup(
        <Toolbar label="Historique" tone="glass" size="lg">
          <IconButton icon="undo" label="Annuler" />
        </Toolbar>,
      ),
    ).toContain('class="toolbar glass lg"');
    expect(renderToStaticMarkup(<Button tone="glass">Enregistrer</Button>)).toContain('class="btn on-glass"');
    expect(
      renderToStaticMarkup(
        <Button tone="glass" variant="ghost">
          Calques
        </Button>,
      ),
    ).toContain('class="btn ghost on-glass glass"');
    expect(renderToStaticMarkup(<Button>OK</Button>)).toContain('class="btn"');
  });
});

// the layout happy-dom does not compute: a group at (0, 0), its buttons 36 px, one under the other from 3 px
const TOOLS: IconName[] = ['cursor', 'brush', 'eraser'];
function rect(this: HTMLElement): DOMRect {
  const i = this.dataset.i === undefined ? -1 : Number(this.dataset.i);
  const [x, y, w, h] = i < 0 ? [0, 0, 42, 120] : [3, 3 + 38 * i, 36, 36];
  return { x, y, left: x, top: y, width: w, height: h, right: x + w, bottom: y + h, toJSON: () => ({}) };
}
function Tools({ start = 'cursor' as IconName | null }) {
  const [on, setOn] = useState<IconName | null>(start);
  return (
    <Toolbar label="Outils" orientation="vertical" size="lg" tone="glass" glide>
      {TOOLS.map((t, i) => (
        <IconButton
          key={t}
          icon={t}
          label={t}
          data-i={i}
          pressed={on === t}
          onClick={() => setOn(on === t ? null : t)}
        />
      ))}
    </Toolbar>
  );
}
const pieces = () => [...document.querySelectorAll<HTMLElement>('.glide > i')].map(p => p.style.transform);

describe('the gliding round', () => {
  let reduce = false;
  const animate = vi.fn((frames: Keyframe[]) => ({ frames, cancel: vi.fn() }));
  beforeEach(() => {
    reduce = false;
    animate.mockClear();
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(rect);
    Object.defineProperty(Element.prototype, 'animate', { value: animate, configurable: true, writable: true });
    vi.stubGlobal('matchMedia', (q: string) => ({ matches: reduce && q.includes('reduce'), media: q }));
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  test('rests under the pressed button, without gliding at first', () => {
    render(<Tools />);
    const mark = document.querySelector<HTMLElement>('.toolbar.has-glide > .glide')!;
    expect(mark.getAttribute('aria-hidden')).toBe('true');
    expect(mark.style.opacity).toBe('1');
    expect(mark.style.getPropertyValue('--glide-size')).toBe('36px');
    expect(pieces()).toEqual(['translate(3px, 3px) scale(1)', 'translate(3px, 3px) scale(1)', expect.any(String)]);
    expect(animate).not.toHaveBeenCalled();
  });
  test('glides to the new choice: each piece animated (transform only), resting there', async () => {
    render(<Tools />);
    await userEvent.click(screen.getByRole('button', { name: 'eraser' }));
    expect(pieces().slice(0, 2)).toEqual(['translate(3px, 79px) scale(1)', 'translate(3px, 79px) scale(1)']);
    expect(animate).toHaveBeenCalledTimes(3);
    const frames = animate.mock.calls[0]![0];
    expect(Object.keys(frames[0]!).sort()).toEqual(['offset', 'transform']);
    expect(frames[0]!.transform).toBe('translate(3px, 3px) scale(1)');
  });
  test('under reduced motion it jumps', async () => {
    reduce = true;
    render(<Tools />);
    await userEvent.click(screen.getByRole('button', { name: 'brush' }));
    expect(pieces()[0]).toBe('translate(3px, 41px) scale(1)');
    expect(animate).not.toHaveBeenCalled();
  });
  test('hidden while no button is pressed', async () => {
    render(<Tools />);
    await userEvent.click(screen.getByRole('button', { name: 'cursor' }));
    expect(document.querySelector<HTMLElement>('.glide')!.style.opacity).toBe('0');
  });
  test('a Toolbar without glide has no round; a glass Segmented has one', async () => {
    render(
      <Toolbar label="Zoom">
        <IconButton icon="zoomIn" label="Zoomer" pressed />
      </Toolbar>,
    );
    expect(document.querySelector('.glide')).toBeNull();
    cleanup();
    function Points() {
      const [v, setV] = useState<'corner' | 'smooth'>('corner');
      const options = [
        { value: 'corner' as const, label: 'Angle', 'data-i': 0 },
        { value: 'smooth' as const, label: 'Lisse', 'data-i': 1 },
      ];
      return <Segmented tone="glass" label="Type de point" value={v} onChange={setV} options={options} />;
    }
    render(<Points />);
    const group = screen.getByRole('group', { name: 'Type de point' });
    expect(group.className).toBe('seg-group on-glass has-glide');
    await userEvent.click(screen.getByRole('button', { name: 'Lisse' }));
    expect(screen.getByRole('button', { name: 'Lisse' }).getAttribute('aria-pressed')).toBe('true');
    expect(pieces()[0]).toBe('translate(3px, 41px) scale(1)');
    expect(animate).toHaveBeenCalledTimes(3);
  });
});
