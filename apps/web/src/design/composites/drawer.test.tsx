// @vitest-environment happy-dom
// Drawer: the left one alone, the right one after its backdrop; its body and heading.
import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, test, vi } from 'vitest';
import { Drawer, DrawerBody, DrawerHeading } from '..';
import { outline, outlineAll } from '../../testing/outline';

test('Drawer: the left one alone, the right one after its backdrop; DrawerBody', () => {
  expect(
    outline(
      <Drawer side="left" open={false}>
        x
      </Drawer>,
    ),
  ).toEqual({ tag: 'aside', classes: ['drawer', 'drawer-left'], children: ['x'] });
  expect(
    outlineAll(
      <Drawer side="right" open>
        <DrawerBody>y</DrawerBody>
      </Drawer>,
    ),
  ).toEqual([
    { tag: 'div', classes: ['backdrop', 'is-open'] },
    {
      tag: 'aside',
      classes: ['drawer', 'drawer-right', 'is-open'],
      children: [
        {
          tag: 'div',
          classes: ['scroll-area', 'vertical'],
          children: [{ tag: 'div', classes: ['drawer-body', 'scroll-area-view'], children: ['y'] }],
        },
      ],
    },
  ]);
});

test('DrawerHeading: a rule, then the title', () => {
  expect(outlineAll(<DrawerHeading>Jeu</DrawerHeading>)).toEqual([
    { tag: 'hr', classes: ['drawer-rule'] },
    { tag: 'h3', classes: ['drawer-heading'], children: ['Jeu'] },
  ]);
});

test('Drawer: a click on the right one’s backdrop closes it', async () => {
  const onClose = vi.fn();
  const { container } = render(<Drawer side="right" open onClose={onClose} />);
  await userEvent.click(container.querySelector('.backdrop')!);
  expect(onClose).toHaveBeenCalledOnce();
});
