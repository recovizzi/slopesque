// @vitest-environment happy-dom
// The surfaces and lists: markup, the one remove control of Thumb, the controlled ListRow and Choice, the file drop.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderToStaticMarkup as html } from 'react-dom/server';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { Choice, DropZone, EmptyState, List, ListRow, LoadingState, Note, PageCard, Panel, PanelHead, Thumb } from '.';
import { dragHasFiles, isImage, pickDropped, useFileDrop } from './hooks';

afterEach(cleanup);
const file = (name: string, type: string) => new File(['x'], name, { type });

describe('markup', () => {
  test('Panel and PanelHead', () => {
    expect(html(<Panel>x</Panel>)).toBe('<div class="panel">x</div>');
    expect(html(<Panel as="section" tone="danger" pad="lg" elevated />)).toBe(
      '<section class="panel danger pad-lg elevated"></section>',
    );
    expect(html(<PanelHead title="Vote" aside="2/4" />)).toBe(
      '<div class="panel-head"><b class="panel-title">Vote</b><span class="panel-aside">2/4</span></div>',
    );
  });
  test('PageCard: its tones', () => {
    expect(html(<PageCard title="Oups" tone="offline" />)).toBe('<div class="room-card offline"><h1>Oups</h1></div>');
    expect(html(<PageCard title="Bienvenue" tone="accent" />)).toBe(
      '<div class="room-card accent"><h1>Bienvenue</h1></div>',
    );
  });
  test('Note align and size, EmptyState (framed), LoadingState', () => {
    expect(html(<Note align="center">x</Note>)).toBe('<p class="note align-center">x</p>');
    expect(
      html(
        <Note align="center" size="inherit">
          x
        </Note>,
      ),
    ).toBe('<p class="note align-center inherit">x</p>');
    expect(html(<EmptyState action={<i />}>Rien</EmptyState>)).toBe(
      '<div class="empty-state"><p class="note align-center">Rien</p><i></i></div>',
    );
    expect(
      html(
        <EmptyState framed className="x">
          Rien
        </EmptyState>,
      ),
    ).toBe('<div class="empty-state framed x"><p class="note align-center inherit">Rien</p></div>');
    expect(html(<LoadingState>Connexion…</LoadingState>)).toContain('role="status" aria-busy="true"');
  });
  test('Choice keeps its markup, and gains media, tile and selected', () => {
    expect(html(<Choice title="A" help="b" onClick={() => undefined} />)).toBe(
      '<button class="choice" type="button"><b>A</b><small>b</small></button>',
    );
    const m = html(<Choice title="A" media={<i />} layout="tile" selected onClick={() => undefined} />);
    expect(m).toContain('class="choice tile with-media"');
    expect(m).toContain('aria-pressed="true"');
    expect(m).toContain('<span class="choice-media"><i></i></span>');
    const c = html(
      <Choice title="A" layout="tile" current className="act-tile" onClick={() => undefined}>
        <i>en cours</i>
      </Choice>,
    );
    expect(c).toBe(
      '<button class="choice tile act-tile" type="button" aria-current="true"><b>A</b><i>en cours</i></button>',
    );
  });
});

describe('List and ListRow', () => {
  test('the variant is a class (none when framed); a tooltip on the row', () => {
    expect(html(<List>{null}</List>)).toBe('<ul class="list"></ul>');
    expect(html(<List variant="divided">{null}</List>)).toBe('<ul class="list divided"></ul>');
    const row = html(<ListRow title="Léa" tooltip="Pas toi" disabled onClick={() => undefined} />);
    expect(row).toContain(
      '<button class="list-row-body" type="button" disabled="" aria-pressed="false" title="Pas toi">',
    );
  });
  test('a plain row is not a button; current says so', () => {
    render(
      <List>
        <ListRow title="Léa" current />
      </List>,
    );
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.getByRole('listitem').getAttribute('aria-current')).toBe('true');
  });
  test('a clickable row is controlled: a click asks, selected says', async () => {
    const onClick = vi.fn();
    const { rerender } = render(
      <List>
        <ListRow title="Salon" onClick={onClick} />
      </List>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Salon' }));
    expect(onClick).toHaveBeenCalledOnce();
    expect(screen.getByRole('button').getAttribute('aria-pressed')).toBe('false');
    rerender(
      <List>
        <ListRow title="Salon" selected onClick={onClick} />
      </List>,
    );
    expect(screen.getByRole('button').getAttribute('aria-pressed')).toBe('true');
  });
  test('bare: rows apart without a frame', () => {
    expect(
      html(
        <List as="ol" variant="bare" className="ranking">
          <ListRow title="Léa" />
        </List>,
      ),
    ).toContain('<ol class="list bare ranking">');
  });
});

describe('Thumb', () => {
  test('one remove button, labelled, only when asked', async () => {
    const onRemove = vi.fn();
    const { rerender } = render(<Thumb src="a.png" />);
    expect(screen.queryByRole('button')).toBeNull();
    rerender(<Thumb src="a.png" onRemove={onRemove} />);
    await userEvent.click(screen.getByRole('button', { name: "Retirer l'image" }));
    expect(onRemove).toHaveBeenCalledOnce();
    rerender(<Thumb src="a.png" onRemove={onRemove} removeLabel="Retirer la photo" />);
    expect(screen.getByRole('button', { name: 'Retirer la photo' }).dataset.tip).toBe('Retirer la photo');
  });
  test('the same corner puts back what was taken off: an arrow, « Remettre l’image » in the tooltip', async () => {
    const onRestore = vi.fn();
    render(<Thumb onRestore={onRestore}>{null}</Thumb>);
    const back = screen.getByRole('button', { name: "Remettre l'image" });
    expect(back.className).toBe('thumb-remove restore');
    expect(back.dataset.tip).toBe("Remettre l'image");
    await userEvent.click(back);
    expect(onRestore).toHaveBeenCalledOnce();
  });
  test('children instead of the image: the profile photo', () => {
    const { container } = render(
      <Thumb onRemove={() => undefined} className="photo-wrap">
        <b>L</b>
      </Thumb>,
    );
    expect(container.querySelector('.thumb.photo-wrap > b')).not.toBeNull();
    expect(container.querySelector('img')).toBeNull();
    expect(screen.getByRole('button', { name: "Retirer l'image" })).toBeTruthy();
  });
  test('its picture is not draggable (dropped back on its zone, it would be sent again)', () => {
    expect(html(<Thumb src="a.png" fit="contain" />)).toContain(
      '<img class="thumb-img contain" src="a.png" alt="" draggable="false"/>',
    );
  });
});

describe('file drop', () => {
  test('pure rules: files only, images by default', () => {
    expect(dragHasFiles(['Files'])).toBe(true);
    expect(dragHasFiles(['text/plain'])).toBe(false);
    expect(isImage(file('a.png', 'image/png'))).toBe(true);
    expect(pickDropped([file('a.txt', 'text/plain'), file('b.png', 'image/png')])?.name).toBe('b.png');
    expect(pickDropped([file('a.txt', 'text/plain')])).toBeUndefined();
    expect(pickDropped([file('a.txt', 'text/plain')], () => true)?.name).toBe('a.txt');
  });
  test('DropZone: hint while a file is over, the image given on drop', () => {
    const onFile = vi.fn();
    const { container } = render(
      <DropZone label="Dépose" onFile={onFile}>
        x
      </DropZone>,
    );
    const zone = container.firstElementChild as HTMLElement;
    const png = file('a.png', 'image/png');
    fireEvent.dragOver(zone, { dataTransfer: { types: ['Files'], files: [png] } });
    expect(zone.classList.contains('is-drop')).toBe(true);
    fireEvent.drop(zone, { dataTransfer: { types: ['Files'], files: [png] } });
    expect(onFile).toHaveBeenCalledWith(png);
    expect(zone.classList.contains('is-drop')).toBe(false);
  });
  test('DropZone onFiles: every image dropped at once, in order, the others left', () => {
    const onFiles = vi.fn();
    const { container } = render(
      <DropZone label="Dépose" onFiles={onFiles}>
        x
      </DropZone>,
    );
    const zone = container.firstElementChild as HTMLElement;
    const [a, b] = [file('a.png', 'image/png'), file('b.gif', 'image/gif')];
    fireEvent.drop(zone, { dataTransfer: { types: ['Files'], files: [a, file('c.txt', 'text/plain'), b] } });
    expect(onFiles).toHaveBeenCalledWith([a, b]);
  });
  test('useFileDrop: the hook gives over and the handlers', () => {
    const onFile = vi.fn();
    function Zone() {
      const { over, bind } = useFileDrop({ onFile });
      return (
        <div data-testid="z" data-over={over} {...bind}>
          z
        </div>
      );
    }
    render(<Zone />);
    const zone = screen.getByTestId('z');
    fireEvent.dragOver(zone, { dataTransfer: { types: ['Files'], files: [] } });
    expect(zone.dataset.over).toBe('true');
    fireEvent.dragLeave(zone, { relatedTarget: null });
    expect(zone.dataset.over).toBe('false');
  });
  test('DropZone ignores text, a non-image, and a disabled zone', () => {
    const onFile = vi.fn();
    const { container, rerender } = render(
      <DropZone label="Dépose" onFile={onFile}>
        x
      </DropZone>,
    );
    const zone = container.firstElementChild as HTMLElement;
    fireEvent.dragOver(zone, { dataTransfer: { types: ['text/plain'], files: [] } });
    expect(zone.classList.contains('is-drop')).toBe(false);
    fireEvent.drop(zone, { dataTransfer: { types: ['Files'], files: [file('a.txt', 'text/plain')] } });
    expect(onFile).not.toHaveBeenCalled();
    rerender(
      <DropZone label="Dépose" onFile={onFile} enabled={false}>
        x
      </DropZone>,
    );
    fireEvent.dragOver(zone, { dataTransfer: { types: ['Files'], files: [] } });
    expect(zone.classList.contains('is-drop')).toBe(false);
  });
});
