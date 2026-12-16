// @vitest-environment happy-dom
// The glass's colours (openspec ui-library, « Contrôles sur le verre »): one rule — glass.css redefines the theme's
// tokens on `.glass` and `.glass-tone` — read by every piece placed on the glass or opened from it: a Menu inside a
// glass Toolbar, a Menu or a Modal tone="glass", a Floating opened from a button on the glass; a pressed toggle there
// in the accent. happy-dom computes no colour: the structure here, the colours in the screenshots (.ai-docs) and ?kit.
import { readFileSync } from 'node:fs';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, test, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { ICONS } from '../primitives/icons';
import {
  Floating,
  FloatingMenu,
  Glass,
  GlassToneButton,
  GlassToneProvider,
  Icon,
  IconButton,
  Menu,
  MenuItem,
  Modal,
  Popover,
  RulesModal,
  Toolbar,
} from '..';
import { useGlassTone } from './GlassTone';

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
    expect(scope).toContain('color-scheme: var(--glass-scheme)');
  });
  test('the statuses’ inks: the tone’s own on the glass (the theme’s red is too dark there, or too light)', () => {
    expect(scope).toMatch(/--danger: var\(--glass-danger\);/);
    expect(scope).toMatch(/--warn: var\(--glass-warn\);/);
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

describe('the hardened dark glass (openspec add-draw-motion, « Verre lisible sur tout fond »)', () => {
  const [glassCss, buttonCss] = ['primitives/glass', 'primitives/button'].map(f =>
    readFileSync(`src/design/${f}.css`, 'utf8'),
  );
  test('no filter at all under less transparency or more contrast (the tokens make it opaque)', () => {
    const rule =
      glassCss.match(
        /@media \(prefers-reduced-transparency: reduce\), \(prefers-contrast: more\) \{([^@]*)\n\}/,
      )?.[1] ?? '';
    expect(rule).toContain('backdrop-filter: none');
  });
  test('what is on an accent fill reads --accent-text: the pressed xs button, the main button', () => {
    expect(buttonCss).toMatch(/\.btn\.xs\[aria-pressed='true'\] \{[^}]*color: var\(--accent-text\);/);
    expect(buttonCss).toMatch(/\.btn \{[^}]*color: var\(--btn-ink, var\(--accent-text\)\);/);
  });
});

describe('the tone of the interface (GlassTone)', () => {
  const [glassCss, tokensCss] = ['primitives/glass', 'tokens/tokens'].map(f =>
    readFileSync(`src/design/${f}.css`, 'utf8'),
  );
  const frost = tokensCss.match(/\[data-glass='frost'\] \{([^}]*)\}/)?.[1] ?? '';

  test('the frost redefines every token of the tone, the glass reads them without setting any', () => {
    for (const token of [
      '--glass-tint: var(--frost-tint)',
      '--glass-ink: var(--frost-ink)',
      '--glass-muted: var(--frost-muted)',
      '--glass-opacity: 78%',
      '--glass-opacity-strong: 90%',
      '--glass-hover-share: 10%',
      '--glass-blur: 16px',
      '--glass-edge: var(--frost-edge)',
      '--glass-highlight: var(--frost-highlight)',
      '--glass-danger: var(--frost-danger)',
      '--glass-warn: var(--frost-warn)',
    ])
      expect(frost).toContain(token);
    expect(tokensCss).toMatch(/--frost-tint: #f7f7f9;/);
    expect(tokensCss).toMatch(/--frost-ink: #16161a;/);
    expect(tokensCss).toMatch(/--frost-muted: #3c3c46;/);
    // the one setting left: a browser without backdrop-filter shows the glass opaque
    const sets = glassCss.replace(/@supports[\s\S]*$/, '').match(/--glass-[a-z-]+(?=:)/g) ?? [];
    expect(sets).toEqual([]);
  });
  test('dark: the hardened tone, in the tokens', () => {
    expect(tokensCss).toMatch(/--glass-opacity: 82%;/);
    expect(tokensCss.replace(/\s+/g, ' ')).toMatch(
      /--glass-muted: color-mix\( ?in srgb, var\(--glass-ink\) 90%, transparent ?\)/,
    );
    expect(tokensCss).toMatch(/--glass-ink: var\(--on-color\);/);
  });
  test('opaque and unblurred for less transparency or more contrast, in both tones', () => {
    const rule =
      tokensCss.match(
        /@media \(prefers-reduced-transparency: reduce\), \(prefers-contrast: more\) \{([^@]*)\n\}/,
      )?.[1] ?? '';
    expect(rule).toMatch(/:root,\s*\[data-glass\]/);
    expect(rule).toContain('--glass-opacity: 100%');
    expect(rule).toContain('--glass-blur: 0px');
    expect(tokensCss.indexOf('@media (prefers-reduced-transparency')).toBeGreaterThan(
      tokensCss.indexOf("[data-glass='frost']"),
    );
  });
  test('no « --on-color » left on the glass: its ink is --glass-ink', () => {
    expect(glassCss.replace(/\/\*[\s\S]*?\*\//g, '')).not.toContain('--on-color');
    expect(glassCss).toMatch(/\.btn\.ghost\.glass \{[^}]*color: var\(--btn-ink, var\(--glass-ink\)\)/);
  });

  function Probe() {
    return <i data-testid="tone">{String(useGlassTone())}</i>;
  }
  test('read with useGlassTone: null without an interface, its tone within', () => {
    render(<Probe />);
    expect(screen.getByTestId('tone').textContent).toBe('null');
    cleanup();
    render(
      <GlassToneProvider tone="frost">
        <Probe />
      </GlassToneProvider>,
    );
    expect(screen.getByTestId('tone').textContent).toBe('frost');
  });
  test('a Menu and a Modal tone="glass", and a Floating opened from the glass, carry it; without one, nothing', () => {
    render(
      <GlassToneProvider tone="frost">
        <Menu label="Grille" tone="glass">
          <MenuItem onClick={() => {}}>Grille visible</MenuItem>
        </Menu>
        <Menu label="Trier">
          <MenuItem onClick={() => {}}>Par nom</MenuItem>
        </Menu>
        <Modal title="Durée" tone="glass" onClose={() => {}}>
          <p className="modal-text">100 ms</p>
        </Modal>
        <Modal title="Renommer" onClose={() => {}}>
          <p className="modal-text">Nom</p>
        </Modal>
        <Glass>
          <IconButton icon="more" label="Actions" />
        </Glass>
      </GlassToneProvider>,
    );
    expect(screen.getByRole('menu', { name: 'Grille' }).dataset.glass).toBe('frost');
    expect(screen.getByRole('menu', { name: 'Trier' }).dataset.glass).toBeUndefined();
    expect(screen.getByRole('dialog', { name: 'Durée' }).dataset.glass).toBe('frost');
    expect(screen.getByRole('dialog', { name: 'Renommer' }).dataset.glass).toBeUndefined();
    render(
      <GlassToneProvider tone="frost">
        <Floating
          anchor={screen.getByRole('button', { name: 'Actions' })}
          onClose={() => {}}
          portal
          data-testid="pop"
        />
      </GlassToneProvider>,
    );
    expect(screen.getByTestId('pop').dataset.glass).toBe('frost');
  });
  test('the viewer: no interface, the menu keeps no tone (dark)', () => {
    render(
      <Menu label="Grille" tone="glass">
        <MenuItem onClick={() => {}}>Grille visible</MenuItem>
      </Menu>,
    );
    expect(screen.getByRole('menu').dataset.glass).toBeUndefined();
  });
});

describe('the theme button’s icon', () => {
  test('glassTone: a pane half tinted, in the registry, drawn in the text colour', () => {
    const html = renderToStaticMarkup(<Icon name="glassTone" />);
    expect(ICONS).toHaveProperty('glassTone');
    expect(html).toContain('stroke="currentColor"');
    expect(html).toContain('fill="currentColor"');
  });
});

describe('the theme button (GlassToneButton): one piece for every interface with a tone', () => {
  test('its tooltip says the tone and the next; a click asks for the other', () => {
    const asked = vi.fn();
    render(<GlassToneButton value="dark" onChange={asked} size="lg" shape="round" tone="glass" />);
    const dark = screen.getByRole('button', { name: 'Interface sombre — passer à la givrée' });
    expect(dark.dataset.tip).toBe('Interface sombre — passer à la givrée');
    expect(dark.classList).toContain('glass');
    fireEvent.click(dark);
    expect(asked).toHaveBeenLastCalledWith('frost');
    cleanup();
    render(<GlassToneButton value="frost" onChange={asked} size="sm" />);
    fireEvent.click(screen.getByRole('button', { name: 'Interface givrée — passer à la sombre' }));
    expect(asked).toHaveBeenLastCalledWith('dark');
  });
});
