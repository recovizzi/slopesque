// @vitest-environment happy-dom
// DropZone and useFileDrop: files dropped, images by default; a drag of files a zone doesn't take refused (no hint) or
// left to a zone around it that takes it.
import { createEvent, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, test, vi } from 'vitest';
import { DropZone } from '..';
import { dragHasFiles, dragTakes, isImage, isImageType, pickDropped, useFileDrop } from '../hooks';

const file = (name: string, type: string) => new File(['x'], name, { type });
/** A drag of files over `el` telling their types: the effect the zones left, and whether the drag was cancelled. */
function dragOver(el: Element, files: readonly File[]) {
  const items = files.map(f => ({ kind: 'file', type: f.type }));
  const e = createEvent.dragOver(el, { dataTransfer: { types: ['Files'], items, files } });
  fireEvent(el, e);
  return { effect: (e as DragEvent).dataTransfer?.dropEffect, cancelled: e.defaultPrevented };
}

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

  test('the types a drag tells: one taken, an unknown one maybe, a drag that tells nothing maybe', () => {
    const f = (type: string) => ({ kind: 'file', type });
    expect(dragTakes([f('image/png')], isImageType)).toBe(true);
    expect(dragTakes([f('audio/mpeg')], isImageType)).toBe(false);
    expect(dragTakes([f('audio/mpeg'), f('image/gif')], isImageType)).toBe(true);
    expect(dragTakes([f('')], isImageType)).toBe(true);
    expect(dragTakes([], isImageType)).toBe(true);
    expect(dragTakes([{ kind: 'string', type: 'text/uri-list' }, f('audio/ogg')], isImageType)).toBe(false);
  });
  test('a sound dragged over an image zone: no hint, the drop refused; any file when `accept` is given', () => {
    const { container, rerender } = render(
      <DropZone label="Dépose ton image" onFile={() => {}}>
        x
      </DropZone>,
    );
    const zone = container.firstElementChild as HTMLElement;
    const mp3 = file('a.mp3', 'audio/mpeg');
    expect(dragOver(zone, [mp3])).toEqual({ effect: 'none', cancelled: true });
    expect(zone.classList.contains('is-drop')).toBe(false);
    expect(dragOver(zone, [file('a.webp', 'image/webp')]).effect).toBe('copy');
    expect(zone.classList.contains('is-drop')).toBe(true);
    rerender(
      <DropZone label="Dépose ton fichier" accept={() => true} onFile={() => {}}>
        x
      </DropZone>,
    );
    expect(dragOver(zone, [mp3]).effect).toBe('copy');
    expect(zone.classList.contains('is-drop')).toBe(true);
  });
  test('zones inside each other: each shows its hint for what it takes, the drop goes to the one that takes it', () => {
    const [onImage, onSound] = [vi.fn(), vi.fn()];
    const isSound = (f: File) => f.type.startsWith('audio/');
    render(
      <DropZone label="Dépose ton son" accept={isSound} acceptType={t => t.startsWith('audio/')} onFile={onSound}>
        <DropZone label="Dépose ton image" onFile={onImage}>
          <span>page</span>
        </DropZone>
      </DropZone>,
    );
    const page = screen.getByText('page'),
      inner = page.parentElement!,
      outer = inner.parentElement!;
    const hints = () => [inner, outer].map(z => z.classList.contains('is-drop'));
    const mp3 = file('a.mp3', 'audio/mpeg'),
      png = file('a.png', 'image/png');
    expect(dragOver(page, [mp3]).effect).toBe('copy');
    expect(hints()).toEqual([false, true]);
    fireEvent.drop(page, { dataTransfer: { types: ['Files'], files: [mp3] } });
    expect(onSound).toHaveBeenCalledWith(mp3);
    expect(onImage).not.toHaveBeenCalled();
    expect(dragOver(page, [png]).effect).toBe('copy');
    expect(hints()).toEqual([true, false]);
    fireEvent.drop(page, { dataTransfer: { types: ['Files'], files: [png] } });
    expect(onImage).toHaveBeenCalledWith(png);
    expect(onSound).toHaveBeenCalledTimes(1);
  });
  test('a drop a part inside took for itself (a text being written) is not taken again', () => {
    const onFile = vi.fn();
    render(
      <DropZone label="Dépose ton image" onFile={onFile}>
        <div
          ref={el => {
            // as ProseMirror does: its own listener, which cancels the drop it puts in its text
            const own = (e: Event) => e.preventDefault();
            el?.addEventListener('drop', own);
            return () => el?.removeEventListener('drop', own);
          }}
        >
          texte
        </div>
      </DropZone>,
    );
    const png = file('a.png', 'image/png');
    fireEvent.drop(screen.getByText('texte'), { dataTransfer: { types: ['Files'], files: [png] } });
    expect(onFile).not.toHaveBeenCalled();
    fireEvent.drop(screen.getByText('texte').parentElement!, { dataTransfer: { types: ['Files'], files: [png] } });
    expect(onFile).toHaveBeenCalledWith(png);
  });
});
