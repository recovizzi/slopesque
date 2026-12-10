// @vitest-environment happy-dom
// List and ListRow: rows of media, text and aside.
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderToStaticMarkup as html } from 'react-dom/server';
import { describe, expect, test, vi } from 'vitest';
import { List, ListRow } from '..';
import { outline } from '../../testing/outline';

describe('List and ListRow', () => {
  test('the variant is a class (none when framed); a tooltip on the row', () => {
    expect(outline(<List>{null}</List>)).toEqual({ tag: 'ul', classes: ['list'] });
    expect(outline(<List variant="divided">{null}</List>)).toEqual({ tag: 'ul', classes: ['divided', 'list'] });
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
