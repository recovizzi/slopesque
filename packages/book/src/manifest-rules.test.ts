import { describe, expect, it } from 'vitest';
import { manifestFiles, manifestIssues, mapManifestFiles } from './manifest-rules.js';
import { BookManifestSchema, type BookManifest } from './schema/manifest.js';
import { fixtureManifest, squareBook } from './fixtures.js';
import { manifest } from './test-support.js';

const tex = (n: number) => ({ full: `p${n}`, low: `p${n}-lo`, w: 2048, h: 2048 });
/** Covers and two interior pages, two sounds. */
const book = (): BookManifest => ({
  ...manifest(),
  sheets: 1,
  textures: { pages: [0, 1, 2, 3].map(tex), spine: tex(9), endpapers: [tex(8)] },
  text: [{ pageIndex: 1, plain: 'Il était une fois' }],
  sound: {
    sounds: [
      { id: 'forest', src: 'forest.mp3', kind: 'ambiance', volume: 0.8 },
      { id: 'gull', src: 'gull.mp3', kind: 'effect', volume: 1 },
    ],
    cues: [{ pageIndex: 1, ambiance: 'forest', silence: false, effect: 'gull' }],
    crossfadeMs: 2000,
    duckRatio: 0.6,
    effectQueueMax: 3,
    pageTurnSound: false,
    pageTurnSoundId: null,
    defaultVolume: 0.6,
  },
});

describe('manifestFiles', () => {
  it('lists every texture and sound, with where it is referenced', () => {
    const f = manifestFiles(book());
    expect(f).toHaveLength(4 * 2 + 2 + 2 + 2);
    expect(f[0]).toEqual({ ref: 'p0', kind: 'texture', where: 'textures.pages.0.full' });
    expect(f.at(-1)).toEqual({ ref: 'gull.mp3', kind: 'audio', where: 'sound.sounds.1.src' });
    expect(manifestFiles({ ...book(), sound: null }).every(x => x.kind === 'texture')).toBe(true);
  });

  it('maps the references, and nothing else', () => {
    const m = mapManifestFiles(book(), (ref, kind) => `${kind}:${ref}`);
    expect(m.textures.spine).toEqual({ full: 'texture:p9', low: 'texture:p9-lo', w: 2048, h: 2048 });
    expect(m.sound?.sounds[0]?.src).toBe('audio:forest.mp3');
    expect({ ...m, textures: null, sound: null }).toEqual({ ...book(), textures: null, sound: null });
    expect(mapManifestFiles({ ...book(), sound: null }, r => r).sound).toBeNull();
  });
});

describe('manifestIssues', () => {
  it('finds nothing in a coherent book', () => {
    expect(manifestIssues(book())).toEqual([]);
  });

  it('wants both covers and an even number of interior pages', () => {
    const one = { ...book(), textures: { ...book().textures, pages: [tex(0)] } };
    const odd = { ...book(), textures: { ...book().textures, pages: [0, 1, 2].map(tex) } };
    expect(manifestIssues(one)[0]).toMatch(/^textures\.pages : au moins/);
    expect(manifestIssues(odd)[0]).toMatch(/^textures\.pages : un nombre pair/);
  });

  it('wants its pages two a sheet and the covers (the reader refuses it otherwise)', () => {
    expect(manifestIssues({ ...book(), sheets: 2 })).toEqual(['textures.pages : 4 pages pour 2 feuillets']);
  });

  it('the fixture manifest holds together: its sheets from its pages', () => {
    const pages = [0, 1, 2, 3, 4, 5].map(tex);
    const m = fixtureManifest({ pages, spine: tex(9), endpapers: [] });
    expect(m.sheets).toBe(2);
    expect(manifestIssues(m)).toEqual([]);
  });

  it('refuses indices out of the book and cues naming no sound of their kind', () => {
    const m = book();
    m.text.push({ pageIndex: 4, plain: 'x' });
    m.sound!.sounds.push({ id: 'forest', src: 'again.mp3', kind: 'effect', volume: 1 });
    m.sound!.cues.push(
      { pageIndex: 7, ambiance: null, silence: false, effect: null },
      { pageIndex: 1, ambiance: 'gull', silence: true, effect: 'nothing' },
    );
    expect(manifestIssues(m)).toEqual([
      'text.1.pageIndex : aucune page 4',
      'sound.sounds.2.id : « forest » deux fois',
      'sound.cues.1.pageIndex : aucune page 7',
      'sound.cues.2.pageIndex : la page 1 a déjà son repère',
      'sound.cues.2 : un silence et une ambiance ensemble',
      'sound.cues.2.ambiance : aucune ambiance « gull »',
      'sound.cues.2.effect : aucun bruitage « nothing »',
    ]);
  });
});

describe('the manifest’s binding (D-17)', () => {
  const t = manifest().textures;
  it('a soft book’s has neither board nor spine, and is coherent', () => {
    const m = fixtureManifest({ ...t, pages: Array.from({ length: 6 }, () => t.pages[0]) }, null, 'softcover');
    expect(BookManifestSchema.parse(m)).toEqual(m);
    expect(m.cover).toBeNull();
    expect(m.textures.spine).toBeNull();
    expect(manifestIssues(m)).toEqual([]);
    expect(manifestFiles(m).some(f => f.where.startsWith('textures.spine'))).toBe(false);
  });
  it('refuses a soft book with a board or a spine, a hard one without', () => {
    const soft = { ...manifest(), binding: { kind: 'softcover', finish: 'paper' } } as const;
    const ours = (issues: string[]) => issues.filter(i => /^(cover|textures\.spine) /.test(i));
    expect(ours(manifestIssues(soft))).toEqual([
      'textures.spine : un livre agrafé n’a pas de dos',
      'cover : une couverture souple n’a pas de carton',
    ]);
    const bare = { ...manifest(), cover: null, textures: { ...t, spine: null } };
    expect(ours(manifestIssues(bare)).map(i => i.split(' ')[0])).toEqual(['textures.spine', 'cover']);
  });
  it('a perfect bound book’s has a spine and no board', () => {
    const textures = { ...t, pages: Array.from({ length: 6 }, () => t.pages[0]) };
    const m = fixtureManifest(textures, null, 'perfectbound');
    expect(m.binding).toEqual({ kind: 'perfectbound', finish: 'paper' });
    expect(m.cover).toBeNull();
    expect(m.textures.spine).not.toBeNull();
    expect(manifestIssues(m)).toEqual([]);
  });
  it('refuses a perfect bound book with a board, or no spine', () => {
    const textures = { ...t, pages: Array.from({ length: 6 }, () => t.pages[0]) };
    const m = fixtureManifest(textures, null, 'perfectbound');
    const ours = (issues: string[]) => issues.filter(i => /^(cover|textures\.spine) /.test(i));
    expect(ours(manifestIssues({ ...m, cover: squareBook().book.cover }))).toEqual([
      'cover : une couverture souple n’a pas de carton',
    ]);
    expect(ours(manifestIssues({ ...m, textures: { ...m.textures, spine: null } }))).toEqual([
      'textures.spine : manquant pour un livre avec un dos',
    ]);
  });
});
