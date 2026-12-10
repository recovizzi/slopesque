// @vitest-environment happy-dom
// Button and LinkButton: the classes and attributes the app's look and e2e selectors depend on, a toggle, waiting, greyed with its reason.
import { readFileSync } from 'node:fs';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, test, vi } from 'vitest';
import { Button, LinkButton } from '..';
import { outline } from '../../testing/outline';

test('its variants and sizes, a link, a toggle, waiting, greyed with its reason (and its stylesheet)', () => {
  expect(outline(<Button>Valider</Button>)).toEqual({
    tag: 'button',
    classes: ['btn'],
    attrs: { type: 'button' },
    children: ['Valider'],
  });
  expect(
    outline(
      <Button variant="ghost" size="sm" type="submit">
        Changer
      </Button>,
    ),
  ).toEqual({ tag: 'button', classes: ['btn', 'ghost', 'sm'], attrs: { type: 'submit' }, children: ['Changer'] });
  expect(
    outline(
      <Button variant="danger-fill" size="big" className="code-change-btn">
        x
      </Button>,
    ),
  ).toEqual({
    tag: 'button',
    classes: ['big', 'btn', 'code-change-btn', 'danger-fill'],
    attrs: { type: 'button' },
    children: ['x'],
  });
  expect(
    outline(
      <LinkButton href="https://x.test" external size="big">
        y
      </LinkButton>,
    ),
  ).toEqual({
    tag: 'a',
    classes: ['big', 'btn'],
    attrs: { target: '_blank', rel: 'noopener noreferrer', href: 'https://x.test' },
    children: ['y'],
  });
  // xs, a toggle (aria-pressed), waiting (disabled, aria-busy, its waiting text)
  expect(
    outline(
      <Button variant="ghost" size="xs" pressed data-v="10">
        Pot
      </Button>,
    ),
  ).toEqual({
    tag: 'button',
    classes: ['btn', 'ghost', 'xs'],
    attrs: { type: 'button', 'aria-pressed': 'true', 'data-v': '10' },
    children: ['Pot'],
  });
  expect(outline(<Button pressed={false}>Min</Button>)).toEqual({
    tag: 'button',
    classes: ['btn'],
    attrs: { type: 'button', 'aria-pressed': 'false' },
    children: ['Min'],
  });
  expect(outline(<Button busy>Vérifier</Button>)).toEqual({
    tag: 'button',
    classes: ['btn'],
    attrs: { type: 'button', disabled: '', 'aria-busy': 'true' },
    children: ['Vérification…'],
  });
  expect(
    outline(
      <Button busy busyText="Envoi…" disabled={false}>
        Changer
      </Button>,
    ),
  ).toEqual({
    tag: 'button',
    classes: ['btn'],
    attrs: { type: 'button', disabled: '', 'aria-busy': 'true' },
    children: ['Envoi…'],
  });
  // greyed with its reason (aria-disabled: still focusable, its tooltip), the stylesheet greying it as disabled
  expect(
    outline(
      <Button aria-disabled data-tip="Le document est vide.">
        Envoyer
      </Button>,
    ),
  ).toEqual({
    tag: 'button',
    classes: ['btn'],
    attrs: { type: 'button', 'aria-disabled': 'true', 'data-tip': 'Le document est vide.' },
    children: ['Envoyer'],
  });
  // the stylesheet greys it as it greys a disabled button
  const sheet = document.createElement('style');
  sheet.textContent = readFileSync('src/design/primitives/button.css', 'utf8');
  document.head.append(sheet);
  const { container } = render(
    <>
      <Button aria-disabled>a</Button>
      <Button disabled>b</Button>
      <Button>c</Button>
    </>,
  );
  const look = [...container.querySelectorAll('button')].map(b => {
    const { opacity, cursor, filter } = getComputedStyle(b);
    return [opacity, cursor, filter];
  });
  expect(look.slice(0, 2)).toEqual([
    ['0.4', 'not-allowed', 'none'],
    ['0.4', 'not-allowed', 'none'],
  ]);
  expect(look[2]?.[0]).not.toBe('0.4');
  sheet.remove();
});

test('Button: aria-disabled, the reason as its tip, the click ignored; focusable', async () => {
  const onClick = vi.fn();
  render(
    <Button blocked="Le document est vide." onClick={onClick}>
      Envoyer
    </Button>,
  );
  const b = screen.getByRole('button', { name: 'Envoyer' });
  expect(b.getAttribute('aria-disabled')).toBe('true');
  expect(b.getAttribute('data-tip')).toBe('Le document est vide.');
  expect((b as HTMLButtonElement).disabled).toBe(false);
  await userEvent.click(b);
  expect(onClick).not.toHaveBeenCalled();
});

test('Button: not blocked (null or absent): an ordinary button; an own tip is kept', async () => {
  const onClick = vi.fn();
  render(
    <>
      <Button blocked={null} onClick={onClick}>
        Libre
      </Button>
      <Button blocked="Raison" data-tip="Mon aide">
        Aidé
      </Button>
    </>,
  );
  const free = screen.getByRole('button', { name: 'Libre' });
  expect(free.hasAttribute('aria-disabled')).toBe(false);
  expect(free.hasAttribute('data-tip')).toBe(false);
  await userEvent.click(free);
  expect(onClick).toHaveBeenCalledTimes(1);
  expect(screen.getByRole('button', { name: 'Aidé' }).getAttribute('data-tip')).toBe('Mon aide');
});
