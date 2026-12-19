// @vitest-environment happy-dom
// QrCode: its library loaded on demand (its ground of the same size until then); an image named by its label, the
// modules as one path in the quiet margin, black on white by classes; nothing for a text no code holds.
import { render, screen, waitFor } from '@testing-library/react';
import { expect, test } from 'vitest';
import { QrCode } from '..';
import { qrModules } from '../../lib/qr';

test('before its library is loaded: its ground, its size, its name; then the code', async () => {
  render(<QrCode value="https://exemple.org/livre" label="Code QR du livre" size={200} />);
  const svg = screen.getByRole('img', { name: 'Code QR du livre' });
  expect(svg.getAttribute('width')).toBe('200');
  expect(svg.querySelector('.qr-ground')).not.toBeNull();
  expect(svg.querySelector('.qr-dark')).toBeNull();
  await waitFor(() => expect(svg.querySelector('.qr-dark')).not.toBeNull());
});

test('an svg image named by its label, the margin of 4 modules around the grid', () => {
  render(<QrCode value="https://exemple.org/livre" label="Code QR du livre" size={200} />);
  const svg = screen.getByRole('img', { name: 'Code QR du livre' });
  const n = qrModules('https://exemple.org/livre')!.length;
  expect(svg.getAttribute('viewBox')).toBe(`0 0 ${n + 8} ${n + 8}`);
  expect(svg.getAttribute('width')).toBe('200');
  expect(svg.querySelector('.qr-ground')).not.toBeNull();
  expect(svg.querySelector('.qr-dark')?.getAttribute('d')).toMatch(/^M\d+ \d+h\d+v1h-\d+z/);
});

test('a longer address, a bigger code; an empty one, nothing', () => {
  const { container, rerender } = render(<QrCode value="x" label="Code" />);
  const small = container.querySelector('svg')!.getAttribute('viewBox');
  rerender(<QrCode value={'https://exemple.org/' + 'a'.repeat(120)} label="Code" />);
  expect(container.querySelector('svg')!.getAttribute('viewBox')).not.toBe(small);
  rerender(<QrCode value="" label="Code" />);
  expect(container.querySelector('svg')).toBeNull();
});
