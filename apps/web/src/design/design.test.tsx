// The library renders the app's existing markup (classes, attributes): the look and the e2e selectors depend on it.
import { readFileSync } from 'node:fs';
import { renderToStaticMarkup as html } from 'react-dom/server';
import { describe, expect, test } from 'vitest';
import {
  Badge,
  Button,
  Checkbox,
  Chip,
  Field,
  FileInput,
  IconButton,
  LinkButton,
  Note,
  PageCard,
  Pressable,
  Range,
  Segmented,
  Tabs,
  TextInput,
  InputGroup,
  Timer,
  cls,
  cssVars,
} from '.';
import { Icon } from './primitives/Icon';
import { ICONS, type IconName } from './primitives/icons';

describe('components keep the classes of the app', () => {
  test('Button, LinkButton, IconButton', () => {
    expect(html(<Button>Valider</Button>)).toBe('<button class="btn" type="button">Valider</button>');
    expect(
      html(
        <Button variant="ghost" size="sm" type="submit">
          Changer
        </Button>,
      ),
    ).toBe('<button class="btn ghost sm" type="submit">Changer</button>');
    expect(
      html(
        <Button variant="danger-fill" size="big" className="code-change-btn">
          x
        </Button>,
      ),
    ).toBe('<button class="btn danger-fill big code-change-btn" type="button">x</button>');
    expect(
      html(
        <LinkButton href="https://x.test" external size="big">
          y
        </LinkButton>,
      ),
    ).toBe('<a class="btn big" target="_blank" rel="noopener noreferrer" href="https://x.test">y</a>');
    // xs, a toggle (aria-pressed), waiting (disabled, aria-busy, its waiting text)
    expect(
      html(
        <Button variant="ghost" size="xs" pressed data-v="10">
          Pot
        </Button>,
      ),
    ).toBe('<button class="btn ghost xs" type="button" aria-pressed="true" data-v="10">Pot</button>');
    expect(html(<Button pressed={false}>Min</Button>)).toBe(
      '<button class="btn" type="button" aria-pressed="false">Min</button>',
    );
    expect(html(<Button busy>Vérifier</Button>)).toBe(
      '<button class="btn" type="button" disabled="" aria-busy="true">Vérification…</button>',
    );
    expect(
      html(
        <Button busy busyText="Envoi…" disabled={false}>
          Changer
        </Button>,
      ),
    ).toBe('<button class="btn" type="button" disabled="" aria-busy="true">Envoi…</button>');
    // greyed with its reason (aria-disabled: still focusable, its tooltip), the stylesheet greying it as disabled
    expect(
      html(
        <Button aria-disabled data-tip="Le document est vide.">
          Envoyer
        </Button>,
      ),
    ).toBe('<button class="btn" type="button" aria-disabled="true" data-tip="Le document est vide.">Envoyer</button>');
    expect(readFileSync('src/design/primitives/button.css', 'utf8')).toMatch(
      /\.btn:disabled,\s*\.btn\[aria-disabled='true'\] \{\s*opacity: 0\.4;\s*cursor: not-allowed;\s*filter: none;/,
    );
    expect(html(<IconButton icon="close" label="Fermer" size="sm" />)).toMatch(
      /^<button class="icon-btn sm" type="button" title="Fermer" aria-label="Fermer"><svg /,
    );
  });

  test('InputGroup: the prefix before the field, its tone, its icon', () => {
    expect(
      html(
        <InputGroup addon="http" addonTitle="Non chiffrée">
          <TextInput name="url" />
        </InputGroup>,
      ),
    ).toBe(
      '<div class="input-group"><span class="input-addon" title="Non chiffrée">http</span><input name="url"/></div>',
    );
    expect(
      html(
        <InputGroup addon="https" tone="ok" icon="lock">
          <TextInput />
        </InputGroup>,
      ),
    ).toMatch(/^<div class="input-group"><span class="input-addon ok"><svg .*<\/svg>https<\/span><input\/><\/div>$/);
  });

  test('InputGroup icon-only prefix: a named image, in a tone', () => {
    expect(
      html(
        <InputGroup addon="" tone="danger" icon="unlock" addonLabel="Non sécurisée" addonTitle="Non sécurisée">
          <TextInput />
        </InputGroup>,
      ),
    ).toMatch(/<span class="input-addon danger" title="Non sécurisée" role="img" aria-label="Non sécurisée"><svg /);
  });

  test('InputGroup without a prefix: the field alone', () => {
    expect(
      html(
        <InputGroup addon={null}>
          <TextInput />
        </InputGroup>,
      ),
    ).toBe('<div class="input-group"><input/></div>');
  });

  test('Field, TextInput, Checkbox, Note', () => {
    expect(
      html(
        <Field label="Pseudo">
          <TextInput name="pseudo" />
        </Field>,
      ),
    ).toBe('<label class="field"><span>Pseudo</span><input name="pseudo"/></label>');
    expect(
      html(
        <Field as="div" label="Clé" error="Non">
          <TextInput mono />
        </Field>,
      ),
    ).toBe('<div class="field"><span>Clé</span><input class="mono"/><p class="alert" role="alert">Non</p></div>');
    expect(html(<Checkbox label="Oui" checked readOnly />)).toBe(
      '<label class="check"><input type="checkbox" readOnly="" checked=""/><span>Oui</span></label>',
    );
    expect(html(<Checkbox aria-label="Choisir" className="pick" checked readOnly />)).toBe(
      '<input type="checkbox" class="pick" aria-label="Choisir" readOnly="" checked=""/>',
    );
    expect(html(<Note tone="ok">Joignable</Note>)).toBe('<p class="note ok-note">Joignable</p>');
  });

  test('Pressable, FileInput, Range: the bare element, its look from the feature', () => {
    expect(
      html(
        <Pressable className="seat-kick" data-action="kick" title="Exclure ?">
          x
        </Pressable>,
      ),
    ).toBe('<button type="button" class="seat-kick" data-action="kick" title="Exclure ?">x</button>');
    expect(html(<Pressable type="submit">y</Pressable>)).toBe('<button type="submit">y</button>');
    expect(html(<FileInput accept="image/*" onFiles={() => undefined} />)).toBe(
      '<input type="file" hidden="" accept="image/*"/>',
    );
    expect(html(<Range className="hue-range" min={0} max={359} value={10} readOnly />)).toBe(
      '<input type="range" class="hue-range" min="0" max="359" readOnly="" value="10"/>',
    );
  });

  test('Segmented, Tabs, Badge, Chip, PageCard, Timer', () => {
    expect(
      html(
        <Segmented
          value="a"
          onChange={() => undefined}
          options={[
            { value: 'a', label: 'A' },
            { value: 'b', label: 'B' },
          ]}
        />,
      ),
    ).toBe(
      '<span class="seg-group" role="group"><button type="button" class="seg on" aria-pressed="true" tabindex="0">A</button><button type="button" class="seg" aria-pressed="false" tabindex="-1">B</button></span>',
    );
    expect(
      html(
        <Segmented
          value="b"
          size="xs"
          wrap
          onChange={() => undefined}
          options={[
            { value: 'a', label: '80', disabled: true, 'data-v': 'a' },
            { value: 'b', label: '90', 'data-v': 'b' },
          ]}
        />,
      ),
    ).toBe(
      '<span class="seg-group xs wrap" role="group"><button type="button" class="seg" aria-pressed="false" tabindex="-1" disabled="" data-v="a">80</button><button type="button" class="seg on" aria-pressed="true" tabindex="0" data-v="b">90</button></span>',
    );
    expect(
      html(<Segmented value="a" size="lg" fill onChange={() => undefined} options={[{ value: 'a', label: 'A' }]} />),
    ).toContain('<span class="seg-group lg fill" role="group">');
    expect(
      html(<Tabs variant="pills" value="a" onChange={() => undefined} tabs={[{ id: 'a', label: 'Tendances' }]} />),
    ).toMatch(/^<div class="tabs pills"><div class="tab-list" role="tablist">/);
    expect(
      html(
        <Tabs
          value="b"
          onChange={() => undefined}
          tabs={[
            { id: 'a', label: 'Profil' },
            { id: 'b', label: 'Partie' },
          ]}
        />,
      ),
    ).toBe(
      '<div class="tabs"><div class="tab-list" role="tablist"><button type="button" role="tab" aria-selected="false" class="tab" tabindex="-1">Profil</button><button type="button" role="tab" aria-selected="true" class="tab on" tabindex="0">Partie</button></div></div>',
    );
    // what follows the tabs (a close button) is outside the tablist, which holds only tabs
    expect(
      html(
        <Tabs value="a" onChange={() => undefined} tabs={[{ id: 'a', label: 'Profil' }]}>
          <IconButton icon="close" label="Fermer" />
        </Tabs>,
      ),
    ).toMatch(
      /^<div class="tabs"><div class="tab-list" role="tablist"><button[^>]*role="tab"[^>]*>Profil<\/button><\/div><button class="icon-btn" type="button" title="Fermer" aria-label="Fermer">/,
    );
    expect(html(<Badge tone="wait">En attente</Badge>)).toBe('<span class="tag wait">En attente</span>');
    expect(
      html(
        <Chip color="red" done>
          Léa
        </Chip>,
      ),
    ).toBe('<li class="chip done" style="--c:red"><span class="dot" style="--c:red"></span>Léa ✓</li>');
    expect(
      html(
        <PageCard tone="offline" title="Serveur injoignable">
          <p>…</p>
        </PageCard>,
      ),
    ).toBe('<div class="room-card offline"><h1>Serveur injoignable</h1><p>…</p></div>');
    expect(
      html(
        <Timer ratio={0.5} urgent>
          3 s
        </Timer>,
      ),
    ).toBe(
      '<div class="timer urgent"><div class="meter lg danger timer-bar" aria-hidden="true">' +
        '<span class="meter-fill" style="--p:0.5"></span></div><span class="timer-text">3 s</span></div>',
    );
  });
});

describe('icons', () => {
  test('<Icon> draws its shapes from the registry, stroked (or filled, as « play »)', () => {
    const svg = (n: IconName) => html(<Icon name={n} />).replace(/<\/(path|circle|rect)>/g, '');
    expect(svg('close')).toBe(
      '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"></svg>',
    );
    expect(svg('play')).toBe(
      '<svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true"><path d="M8 5v14l11-7z" fill="currentColor"></svg>',
    );
    for (const n of Object.keys(ICONS) as IconName[]) expect(svg(n)).toMatch(/^<svg viewBox="0 0 24 24".*<\/svg>$/);
  });
});

describe('helpers', () => {
  test('cls joins the names given, the falsy ones left out', () => {
    expect(cls('btn', false, null, undefined, 'sm')).toBe('btn sm');
  });
  test('cssVars writes custom properties, skips the missing ones, keeps the plain ones', () => {
    expect(cssVars({ c: 'var(--accent)', p: 0.5, gone: undefined, none: null })).toEqual({
      '--c': 'var(--accent)',
      '--p': 0.5,
    });
    expect(cssVars({ c: 'x' }, { width: 10 })).toEqual({ width: 10, '--c': 'x' });
    expect(html(<span style={cssVars({ c: 'x' })} />)).toBe('<span style="--c:x"></span>');
  });
});
