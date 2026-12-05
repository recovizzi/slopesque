// @vitest-environment happy-dom
// The editor's glass (openspec add-draw-motion, « Interface sombre ou givrée »): the tone it is given on its root, the
// theme button left of « Aide » (absent when the host imposes the tone), what opens out of the editor in the same
// tone, and the engine that reads its colours again when the tone changes.
import { FULL_PROFILE } from '@slopesque/draw';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import type { GlassTone } from '../../../design';
import { fakeKit } from './test/fake-engine';
import { withRects } from './test/docs';

const fake = vi.hoisted(() => ({ current: null as ReturnType<typeof import('./test/fake-engine').fakeKit> | null }));
vi.mock('./fabric', () => ({ createFabric: () => fake.current!.kit }));

const { DrawEditor } = await import('./DrawEditor');

afterEach(cleanup);

function mount(glass?: GlassTone, onGlassChange?: (tone: GlassTone) => void) {
  fake.current = fakeKit();
  const view = render(
    <DrawEditor
      profile={FULL_PROFILE}
      document={withRects(1)}
      blobs={new Map()}
      onChange={() => {}}
      onClose={() => {}}
      glass={glass}
      onGlassChange={onGlassChange}
    />,
  );
  return { view, root: view.container.querySelector<HTMLElement>('.draw-editor')! };
}
const button = (name: RegExp) => screen.queryByRole('button', { name });

describe('the glass of the editor', () => {
  test('dark without a tone; the root wears the tone it is given', () => {
    expect(mount().root.dataset.glass).toBe('dark');
    cleanup();
    expect(mount('frost').root.dataset.glass).toBe('frost');
  });

  test('the theme button: at the left of « Aide », its tooltip saying the interface and the next', () => {
    mount('dark', () => {});
    const theme = button(/^Interface sombre — passer à la givrée/)!;
    const help = button(/^Aide/)!;
    expect(theme).toBeTruthy();
    expect(theme.compareDocumentPosition(help) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(theme.parentElement).toBe(help.parentElement);
    cleanup();
    mount('frost', () => {});
    expect(button(/^Interface givrée — passer à la sombre/)).toBeTruthy();
  });

  test('a click asks for the other tone', () => {
    const on = vi.fn();
    mount('dark', on);
    fireEvent.click(button(/^Interface sombre/)!);
    expect(on).toHaveBeenLastCalledWith('frost');
    cleanup();
    mount('frost', on);
    fireEvent.click(button(/^Interface givrée/)!);
    expect(on).toHaveBeenLastCalledWith('dark');
  });

  test('no callback: the host imposes the tone, no button', () => {
    mount('frost');
    expect(button(/^Interface/)).toBeNull();
    expect(button(/^Aide/)).toBeTruthy();
  });

  test('a window and a menu of the editor take its tone', () => {
    mount('frost', () => {});
    fireEvent.click(button(/^Aide/)!);
    expect(screen.getByRole('dialog').dataset.glass).toBe('frost');
  });

  test('the engine reads its colours again when the tone changes', async () => {
    const { root } = mount('dark', () => {});
    const engine = fake.current!.engines.at(-1)!;
    const before = engine.themes;
    root.dataset.glass = 'frost';
    await vi.waitFor(() => expect(engine.themes).toBeGreaterThan(before));
  });
});
