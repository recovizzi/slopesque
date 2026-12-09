// @vitest-environment happy-dom
// ImageGrid: pictures picked, removed, captioned; its GIF badge.
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, test, vi } from 'vitest';
import { ImageGrid } from '..';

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

describe('ImageGrid', () => {
  const items = [
    { id: 'a', src: 'a.webp', animated: true },
    { id: 'b', src: 'b.webp', animated: false },
  ];
  test('a caption under each picture, the GIF badge on an animated one, its texts per item', async () => {
    const onPick = vi.fn();
    render(
      <ImageGrid
        items={items}
        alt={i => `:${i.id}:`}
        title={i => `Choisir ${i.id}`}
        caption={i => <b>{i.id}</b>}
        onPick={onPick}
      />,
    );
    expect(document.querySelector('.image-grid.has-caption')).toBeTruthy();
    expect([...document.querySelectorAll('.image-grid-caption')].map(c => c.textContent)).toEqual(['a', 'b']);
    expect(document.querySelectorAll('.image-grid-badge')).toHaveLength(1);
    expect(screen.getByAltText(':b:')).toBeTruthy();
    await userEvent.click(screen.getByTitle('Choisir b'));
    expect(onPick).toHaveBeenCalledWith(items[1]);
  });
});
