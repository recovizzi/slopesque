// @vitest-environment happy-dom
// Thumb: a picture with its remove button.
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderToStaticMarkup as html } from 'react-dom/server';
import { describe, expect, test, vi } from 'vitest';
import { Thumb } from '..';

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
