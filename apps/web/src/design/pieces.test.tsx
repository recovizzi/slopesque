// @vitest-environment happy-dom
// The pieces the other tests leave out: Dot, Select, Who, RichText, Drawer and DrawerBody (their markup), HoverTip (the
// names of a [data-names] in its tip while hovered; a [data-tip] focused with the keyboard), ImageGrid (pick a picture,
// remove one).
import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderToStaticMarkup as html } from 'react-dom/server';
import { describe, expect, test, vi } from 'vitest';
import {
  Button,
  CustomEmoji,
  Dot,
  Drawer,
  DrawerBody,
  DrawerHeading,
  HoverTip,
  IconButton,
  ImageGrid,
  Presence,
  RichText,
  Select,
  Timestamp,
  VisuallyHidden,
  Who,
} from '.';

describe('markup', () => {
  test('Dot: its colour and size', () => {
    expect(html(<Dot color="red" />)).toBe('<span class="dot" style="--c:red"></span>');
    expect(html(<Dot color="red" size="md" className="x" />)).toBe('<span class="dot md x" style="--c:red"></span>');
  });
  test('Who: a name in its colour', () => {
    expect(html(<Who name="Léa" hue={222} />)).toMatch(/^<b style="color:[^"]+">Léa<\/b>$/);
  });
  test('CustomEmoji: named, its alt and title say it; unnamed, decoration', () => {
    const { container } = render(
      <>
        <CustomEmoji url="/e.png" name="kit" />
        <CustomEmoji url="/e.png" />
      </>,
    );
    const [named, bare] = Array.from(container.querySelectorAll('img'));
    expect([named!.className, named!.alt, named!.title, named!.getAttribute('draggable')]).toEqual([
      'emoji-custom',
      ':kit:',
      ':kit:',
      'false',
    ]);
    expect([bare!.alt, bare!.hasAttribute('title')]).toEqual(['', false]);
  });
  test('RichText: no HTML, a link, a custom emoji, a shortcode', () => {
    const out = html(
      <RichText
        text="<b>x</b> exemple.org :kit: :rire:"
        custom={[{ name: 'kit', url: 'k.png' }]}
        codes={c => (c === 'rire' ? '😂' : undefined)}
      />,
    );
    expect(out).toContain('&lt;b&gt;x&lt;/b&gt;');
    expect(out).toMatch(/<a class="msg-link" href="https:\/\/exemple\.org"[^>]*target="_blank"/);
    expect(out).toContain('<img class="emoji-custom" src="k.png" alt=":kit:" title=":kit:"');
    expect(out).toContain('😂');
  });
  test('Drawer: the left one alone, the right one after its backdrop; DrawerBody', () => {
    expect(
      html(
        <Drawer side="left" open={false}>
          x
        </Drawer>,
      ),
    ).toBe('<aside class="drawer drawer-left">x</aside>');
    expect(
      html(
        <Drawer side="right" open>
          <DrawerBody>y</DrawerBody>
        </Drawer>,
      ),
    ).toBe(
      '<div class="backdrop is-open"></div><aside class="drawer drawer-right is-open"><div class="scroll-area vertical"><div class="scroll-area-view drawer-body">y</div></div></aside>',
    );
  });
});

describe('behaviour', () => {
  test('Select: its options, the value chosen', async () => {
    const onChange = vi.fn();
    render(
      <Select
        aria-label="Jeu"
        value="a"
        onChange={onChange}
        options={[
          { value: 'a', label: 'A' },
          { value: 'b', label: 'B' },
          { value: 'c', label: 'C', disabled: true },
        ]}
      />,
    );
    expect(screen.getByRole('option', { name: 'C' })).toHaveProperty('disabled', true);
    await userEvent.selectOptions(screen.getByLabelText('Jeu'), 'b');
    expect(onChange).toHaveBeenCalledWith('b');
  });
  test('VisuallyHidden: a span for the screen readers, its attributes kept', () => {
    expect(html(<VisuallyHidden aria-live="polite">Carte déplacée</VisuallyHidden>)).toBe(
      '<span class="visually-hidden" aria-live="polite">Carte déplacée</span>',
    );
  });
  test('DrawerHeading: a rule, then the title', () => {
    expect(html(<DrawerHeading>Jeu</DrawerHeading>)).toBe(
      '<hr class="drawer-rule"/><h3 class="drawer-heading">Jeu</h3>',
    );
  });
  test('Drawer: a click on the right one’s backdrop closes it', async () => {
    const onClose = vi.fn();
    const { container } = render(<Drawer side="right" open onClose={onClose} />);
    await userEvent.click(container.querySelector('.backdrop')!);
    expect(onClose).toHaveBeenCalledOnce();
  });
  test('HoverTip: the names of what is hovered, then nothing', () => {
    render(
      <>
        <HoverTip />
        <span data-names="Léa, Tom">2</span>
        <span>rien</span>
      </>,
    );
    const tip = document.querySelector<HTMLElement>('.tip')!;
    expect(tip.hidden).toBe(true);
    fireEvent.pointerOver(screen.getByText('2'));
    expect(tip.hidden).toBe(false);
    expect(tip.textContent).toBe('Léa, Tom');
    fireEvent.pointerOver(screen.getByText('rien'));
    expect(tip.hidden).toBe(true);
  });
  test('HoverTip: a button whose menu is open has no tip; the one shown goes when its menu opens', async () => {
    render(
      <>
        <HoverTip />
        <button type="button" data-tip="Plus d’outils" aria-expanded="true">
          ouvert
        </button>
        <button type="button" data-tip="Grille" aria-expanded="false">
          fermé
        </button>
      </>,
    );
    const tip = document.querySelector<HTMLElement>('.tip')!;
    fireEvent.pointerOver(screen.getByText('ouvert'));
    expect(tip.hidden).toBe(true);
    fireEvent.pointerOver(screen.getByText('fermé'));
    expect(tip.hidden).toBe(false);
    act(() => screen.getByText('fermé').setAttribute('aria-expanded', 'true'));
    await act(async () => {});
    expect(tip.hidden).toBe(true);
  });
  test('HoverTip: a [data-tip] focused with the keyboard, its text followed, Escape and the focus gone hide it', async () => {
    render(
      <>
        <HoverTip />
        <Timestamp at={new Date(2026, 10, 28, 14, 32).getTime()} />
        <Presence state="away" since={Date.now() - 2 * 60_000} />
        <button type="button">après</button>
      </>,
    );
    const tip = screen.getByRole('tooltip', { hidden: true });
    await userEvent.tab();
    expect(document.activeElement?.tagName).toBe('TIME');
    expect([tip.hidden, tip.textContent]).toEqual([false, 'samedi 28 novembre 2026 à 14:32']);
    const shell = vi.fn((e: KeyboardEvent) => e.defaultPrevented); // the panel's own Escape (app/hooks.ts)
    addEventListener('keydown', shell);
    await userEvent.keyboard('{Escape}');
    expect(tip.hidden).toBe(true);
    expect(shell).toHaveLastReturnedWith(true); // handled: the panel stays open
    await userEvent.keyboard('{Escape}');
    expect(shell).toHaveLastReturnedWith(false); // no tip shown: the next Escape is the panel's
    removeEventListener('keydown', shell);
    await userEvent.tab();
    expect(tip.textContent).toBe('Absence : 2 min');
    expect(screen.getByRole('img', { name: 'Absence : 2 min' })).toBe(document.activeElement);
    act(() => document.activeElement!.setAttribute('data-tip', 'Absence : 3 min'));
    await act(async () => {}); // the MutationObserver's records
    expect(tip.textContent).toBe('Absence : 3 min');
    await userEvent.tab();
    expect(tip.hidden).toBe(true);
  });
  test('ImageGrid: a picture picked, one removed, the e2e marks on each button', async () => {
    const onPick = vi.fn(),
      onRemove = vi.fn();
    const items = [
      { id: 'a', src: 'a.png', w: 10, h: 10 },
      { id: 'b', src: 'b.png' },
    ];
    const { container } = render(
      <ImageGrid
        items={items}
        alt="Sticker"
        title="Choisir"
        onPick={onPick}
        itemProps={it => ({ 'data-id': it.id })}
        onRemove={onRemove}
        removeTitle="Retirer du salon"
      />,
    );
    expect(container.querySelector('ul.image-grid')?.children).toHaveLength(2);
    await userEvent.click(container.querySelector('[data-id="b"]')!);
    expect(onPick).toHaveBeenCalledWith(items[1]);
    const remove = screen.getAllByRole('button', { name: 'Retirer' });
    expect(remove[0].className).toBe('image-grid-del');
    expect(remove[0].title).toBe('Retirer du salon');
    await userEvent.click(remove[0]);
    expect(onRemove).toHaveBeenCalledWith(items[0]);
  });
  test('ImageGrid: no ✕ without onRemove', () => {
    const { container } = render(
      <ImageGrid items={[{ id: 'a', src: 'a.png' }]} alt="Sticker" title="Mettre" onPick={() => undefined} />,
    );
    expect(container.querySelector('.image-grid-del')).toBeNull();
    expect(container.querySelector('.image-grid-item img')?.getAttribute('alt')).toBe('Sticker');
  });
});

describe('blocked: greyed with its reason', () => {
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

  test('IconButton: « label · reason » as its tip, aria-disabled, the click ignored', async () => {
    const onClick = vi.fn();
    render(<IconButton icon="table" label="Tableau" tip blocked="dans un tableau" onClick={onClick} />);
    const b = screen.getByRole('button', { name: 'Tableau' });
    expect(b.getAttribute('data-tip')).toBe('Tableau · dans un tableau');
    expect(b.getAttribute('aria-disabled')).toBe('true');
    await userEvent.click(b);
    expect(onClick).not.toHaveBeenCalled();
  });

  test('IconButton: not blocked, its label as its title; a title given wins', () => {
    render(
      <>
        <IconButton icon="table" label="Tableau" />
        <IconButton icon="send" label="Partager" blocked="Pas d’adresse" title="Partager l’adresse" />
      </>,
    );
    expect(screen.getByRole('button', { name: 'Tableau' }).getAttribute('title')).toBe('Tableau');
    expect(screen.getByRole('button', { name: 'Partager' }).getAttribute('title')).toBe('Partager l’adresse');
  });
});
