// The versions' words: when (today, yesterday, a day of this year, of another), a version's default name, its line.
import { describe, expect, it } from 'vitest';
import { defaultVersionName, versionLine, versionName, versionWhen } from './model';

const at = (s: string) => new Date(s).getTime();
const NOW = at('2026-12-14T16:05:00');

describe('when a version was kept', () => {
  it('says today, yesterday, then the day', () => {
    expect(versionWhen(at('2026-12-14T15:42:00'), NOW)).toBe('aujourd’hui, 15:42');
    expect(versionWhen(at('2026-12-13T21:10:00'), NOW)).toBe('hier, 21:10');
    expect(versionWhen(at('2026-12-10T18:03:00'), NOW)).toBe('10 déc., 18:03');
    expect(versionWhen(at('2025-12-10T18:03:00'), NOW)).toBe('10 déc. 2025, 18:03');
  });
  it('names a version saved without a name by its date', () => {
    expect(defaultVersionName(at('2026-12-10T18:03:00'))).toBe('Version du 10 déc., 18:03');
    const v = { id: 'v', name: '  ', origin: 'export' as const, at: new Date(at('2026-12-10T18:03:00')).toISOString() };
    expect(versionName(v, NOW)).toBe('Version du 10 déc., 18:03');
    expect(versionName({ ...v, name: 'Avant les couleurs' }, NOW)).toBe('Avant les couleurs');
  });
  it('shows the year of a version from another year, named without a date given', () => {
    const v = { id: 'v', name: '', origin: 'manual' as const, at: new Date(at('2025-12-10T18:03:00')).toISOString() };
    expect(versionName(v, NOW)).toBe('Version du 10 déc. 2025, 18:03');
    expect(versionName({ ...v, at: new Date(at('2026-12-10T18:03:00')).toISOString() }, NOW)).toBe(
      'Version du 10 déc., 18:03',
    );
  });
  it('adds where it comes from, nothing for a version by hand', () => {
    const v = { id: 'v', name: 'x', origin: 'publish' as const, at: new Date(at('2026-12-13T21:10:00')).toISOString() };
    expect(versionLine(v, NOW)).toBe('hier, 21:10 · publiée');
    expect(versionLine({ ...v, origin: 'export' }, NOW)).toBe('hier, 21:10 · exportée');
    expect(versionLine({ ...v, origin: 'restore' }, NOW)).toBe('hier, 21:10 · avant restauration');
    expect(versionLine({ ...v, origin: 'manual' }, NOW)).toBe('hier, 21:10');
  });
});
