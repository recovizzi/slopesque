// @vitest-environment happy-dom
// The glass's colours (openspec ui-library, « Contrôles sur le verre »): one rule — glass.css redefines the theme's
// tokens on `.glass` and `.glass-tone` — read by every piece placed on the glass or opened from it: a Menu inside a
// glass Toolbar, a Menu or a Modal tone="glass", a Floating opened from a button on the glass; a pressed toggle there
// in the accent. happy-dom computes no colour: the structure here, the colours in the screenshots (.ai-docs) and ?kit.
import { readFileSync } from 'node:fs';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, test } from 'vitest';
import { Floating, FloatingMenu, Glass, IconButton, Menu, MenuItem, Modal, Popover, RulesModal, Toolbar } from '..';

afterEach(cleanup);

const GLASS = '.glass, .glass-tone';
const onGlass = (el: Element) => el.closest(GLASS) !== null;

describe('a Menu reads the glass', () => {
  test('opened from a glass Toolbar: inside the glass', () => {
    render(
      <Toolbar label="Outils" tone="glass" size="lg" orientation="vertical">
        <Popover open onClose={() => {}} trigger={<IconButton icon="more" label="Plus d’outils" />}>
          <Menu side="right" label="Plus d’outils">
            <MenuItem icon="hand" checked onClick={() => {}}>
              Main
            </MenuItem>
          </Menu>
        </Popover>
      </Toolbar>,
    );
    expect(onGlass(screen.getByRole('menu'))).toBe(true);
  });

  test('tone="glass": out of the glass, in its colours; a plain Menu keeps the page’s', () => {
    render(
      <>
        <Menu label="Grille" tone="glass">
          <MenuItem onClick={() => {}}>Grille visible</MenuItem>
        </Menu>
        <Menu label="Trier">
          <MenuItem onClick={() => {}}>Par nom</MenuItem>
        </Menu>
      </>,
    );
    expect(screen.getByRole('menu', { name: 'Grille' }).classList).toContain('glass-tone');
    expect(onGlass(screen.getByRole('menu', { name: 'Trier' }))).toBe(false);
  });
});

describe('a window and a Floating read the glass', () => {
  test('Modal and RulesModal tone="glass"; plain by default', () => {
    render(
      <>
        <Modal title="Durée" tone="glass" onClose={() => {}}>
          <p className="modal-text">100 ms</p>
        </Modal>
        <RulesModal title="Dessin — l’aide" tone="glass" onClose={() => {}}>
          <p>Outils</p>
        </RulesModal>
        <Modal title="Renommer" onClose={() => {}}>
          <p className="modal-text">Nom</p>
        </Modal>
      </>,
    );
    expect(screen.getByRole('dialog', { name: 'Durée' }).classList).toContain('glass-tone');
    expect(screen.getByRole('dialog', { name: 'Dessin — l’aide' }).classList).toContain('glass-tone');
    expect(onGlass(screen.getByRole('dialog', { name: 'Renommer' }))).toBe(false);
  });

  test('a Floating takes the tone of its anchor: on the glass (even in <body>), or not', () => {
    render(
      <>
        <Glass>
          <IconButton icon="more" label="Actions" />
        </Glass>
        <IconButton icon="more" label="Ailleurs" />
      </>,
    );
    const fromGlass = screen.getByRole('button', { name: 'Actions' }),
      plain = screen.getByRole('button', { name: 'Ailleurs' });
    render(
      <>
        <Floating anchor={fromGlass} onClose={() => {}} portal data-testid="glass" />
        <FloatingMenu anchor={plain} onClose={() => {}} label="Lien">
          <MenuItem onClick={() => {}}>Copier</MenuItem>
        </FloatingMenu>
      </>,
    );
    expect(screen.getByTestId('glass').classList).toContain('glass-tone');
    expect(onGlass(screen.getByRole('menu', { name: 'Lien' }))).toBe(false);
  });
});

describe('the one rule (glass.css)', () => {
  const [glassCss, buttonCss, tokensCss] = ['primitives/glass', 'primitives/button', 'tokens/tokens'].map(f =>
    readFileSync(`src/design/${f}.css`, 'utf8'),
  );
  const scope = glassCss.match(/\.glass,\s*\.glass-tone\s*\{([^}]*)\}/)?.[1] ?? '';
  test('the glass and what opens from it redefine the tokens the pieces read', () => {
    for (const token of ['--text', '--muted', '--surface', '--surface-2', '--bg', '--border', '--accent-tint'])
      expect(scope).toMatch(new RegExp(`${token}:`));
    expect(scope).toContain('color-scheme: dark');
  });
  test('a pressed toggle: the accent on the glass, its tint elsewhere', () => {
    expect(scope).toMatch(/--pressed-bg: var\(--accent\);/);
    expect(scope).toMatch(/--pressed-ink: var\(--accent-text\);/);
    expect(tokensCss).toMatch(/--pressed-bg: var\(--accent-tint\);/);
    expect(buttonCss).toMatch(/\.icon-btn\[aria-pressed='true'\] \{\s*background: var\(--pressed-bg\);/);
  });
  test('an IconButton pressed on the glass says it', () => {
    render(
      <Glass>
        <IconButton icon="onion" label="Pelure d’oignon" pressed />
      </Glass>,
    );
    const b = screen.getByRole('button', { name: 'Pelure d’oignon' });
    expect(b.getAttribute('aria-pressed')).toBe('true');
    expect(onGlass(b)).toBe(true);
  });
});
