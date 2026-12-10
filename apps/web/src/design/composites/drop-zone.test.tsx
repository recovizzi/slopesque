// @vitest-environment happy-dom
// DropZone and useFileDrop: files dropped, images by default.
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, test, vi } from 'vitest';
import { DropZone } from '..';
import { dragHasFiles, isImage, pickDropped, useFileDrop } from '../hooks';

const file = (name: string, type: string) => new File(['x'], name, { type });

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
