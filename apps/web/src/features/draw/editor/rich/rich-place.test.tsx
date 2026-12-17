// @vitest-environment happy-dom
// Where the « Texte » level puts its parts (spec draw-app « Calque texte riche : le niveau Texte »): the host's box is
// a part of the picture, painted first, so every control of the level — the history, the theme button, « Aide », the
// trail and « Terminé », the box's tools, the zoom — is over it wherever the view takes it; narrow, the trail comes
// right of the tools, in one row with them, so a second column of tools (a low panel) pushes it aside.
import { FULL_PROFILE, makeRich, richOfLines, type EditorProfile } from '@slopesque/draw';
import { render, screen } from '@testing-library/react';
import { expect, test } from 'vitest';
import type { RichBoxProps, RichPlugin } from '../host';
import { Overlay } from '../overlay/Overlay';
import { EditorContext } from '../store/context';
import { plus, storeOf, withRects } from '../test/docs';

const PROFILE: EditorProfile = { ...FULL_PROFILE, rich: { fit: true, valign: true } };
const STYLE = { font: 'inter', size: 12, colour: '#000000', bold: false, italic: false } as const;

const Box = ({ layer }: RichBoxProps) => <div data-testid="box">{layer.id}</div>;
const plugin: RichPlugin = {
  Box,
  pageName: 'Page 3',
  picture: () => new Promise<never>(() => {}),
  key: l => l.id,
};

/** The level open on a rich layer, in a narrow or a wide editor. */
function writing(narrow: boolean) {
  const base = withRects(1);
  const doc = richOfLines([{ text: 'Il était', style: STYLE, align: 'left', leading: null }]);
  const rich = makeRich(base, { w: 300, h: 200, doc, valign: 'top' }, { x: 300, y: 300 });
  const store = storeOf(plus(base, rich), PROFILE);
  store.setState({
    host: { ...store.getState().host, rich: plugin },
    writingRich: { id: rich.id, patch: null, blobs: new Map(), created: null, start: null },
  });
  const { container } = render(
    <EditorContext value={store}>
      <Overlay
        tools={[]}
        title="Page 3"
        send={null}
        saves={false}
        narrow={narrow}
        low={false}
        glass="dark"
        onGlassChange={() => {}}
      />
    </EditorContext>,
  );
  return container;
}

const before = (a: Element, b: Element) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;

test.each([false, true])('the box under every control of the level (narrow: %s)', narrow => {
  const root = writing(narrow);
  const box = root.querySelector('.draw-rich-box')!;
  expect(screen.getByTestId('box')).toBeTruthy();
  for (const name of [/^Annuler/, /^Rétablir/, /^Interface sombre/, 'Terminé', /^Dézoomer/])
    expect(before(box, screen.getByRole('button', { name }))).toBe(true);
  expect(before(box, root.querySelector('.draw-rich-tools')!)).toBe(true);
  expect(before(box, root.querySelector('.draw-levels')!)).toBe(true);
});

test('narrow, the trail in the row of the tools, after them; wide, in the place of the level bar', () => {
  const narrow = writing(true);
  const side = narrow.querySelector('.draw-rich-side')!;
  expect([...side.children].map(c => c.className.split(' ').includes('draw-levels'))).toEqual([false, true]);
  expect(side.firstElementChild!.className).toBe('draw-rich-tools');
  const wide = writing(false);
  expect(wide.querySelector('.draw-rich-side .draw-levels')).toBeNull();
  expect(wide.querySelector('.draw-rich-side > .draw-rich-tools')).toBeTruthy();
  expect(wide.querySelectorAll('.draw-levels')).toHaveLength(1);
});
