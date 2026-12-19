// A book's files (spec « Tout se fabrique dans le panneau », T-170, T-172, T-174, F-179): what the single file, the
// site archive and the publication carry — each page, the spine (none for a stapled book; no board in a soft one's
// manifest) and the endpapers as the 3D book's textures (full and small, from the render pipeline: rendered only when
// not in its cache), the sounds' MP3, the pages' words, and the manifest that names each file by its SHA-256 and
// carries the build hash. Made once, here; each output then places the files (`data:` addresses, folders, the
// server's addresses). One picture at a time, its progress said after each page (then the spine, the endpapers, each
// sound), stopped when asked: nothing kept.
import {
  BookManifestSchema,
  bookBuildHash,
  hasSpine,
  isSoft,
  MANIFEST_VERSION,
  manifestIssues,
  manifestSound,
  pagesText,
  pictureSize,
  RenderPresetSchema,
  resolvePreset,
  sheetsOf,
  type Book,
  type BookManifest,
  type ManifestFileKind,
  type Page,
  type RenderTarget,
  type TextureRef,
} from '@slopesque/book';
import DEFAULT_PRESET from '@slopesque/book-reader/presets/default.json';
import { ENDPAPER, SPINE, type BookRenders } from '../render';
import { sha256 } from '../storage';

/** A file of the book: a texture (WebP) or a sound (MP3). */
export interface BookFile {
  kind: ManifestFileKind;
  blob: Blob;
}

export interface BuiltBook {
  book: Book;
  /** Its files named by their SHA-256 (each output writes their places: mapManifestFiles). */
  manifest: BookManifest;
  files: ReadonlyMap<string, BookFile>;
  /** What the files weigh, each once. */
  bytes: number;
}

export interface BuildJob {
  renders: BookRenders;
  /** A sound's MP3 (its asset); null when it is missing. */
  sound(assetId: string): Promise<Blob | null>;
  /** The reader's fingerprint (`reader.json`): part of the build hash. */
  readerHash: string;
  extensionVersion: string;
  now: Date;
  /** The textures' definition (the book's by default). */
  quality?: Book['presentation']['textureQuality'];
  progress?(done: number, total: number): void;
  signal?: AbortSignal;
}

/** Why a book could not be made, said as is. */
export class BuildError extends Error {}

const DEFAULT = RenderPresetSchema.parse(DEFAULT_PRESET);

/** The manifest's words of the pages, read as they are now. */
async function texts(renders: BookRenders): Promise<BookManifest['text']> {
  const pages: Page[] = [];
  for (const ref of renders.book.pages) {
    const page = await renders.page(ref.id);
    if (!page) throw new BuildError(`La page « ${ref.name} » ne se lit pas.`);
    pages.push(page);
  }
  return pagesText(pages);
}

/** The book's files and its manifest. Rejects with the signal's reason when stopped. */
export async function buildBook(job: BuildJob): Promise<BuiltBook> {
  const { renders, signal } = job;
  const book = renders.book;
  const full: RenderTarget = (job.quality ?? book.presentation.textureQuality) === 'hd' ? 'screen-hd' : 'screen';
  const withSpine = hasSpine(book);
  const things = [...book.pages.map(p => p.id), ...(withSpine ? [SPINE] : []), ENDPAPER];
  const total = things.length + book.sound.sounds.length;
  let done = 0;
  const step = () => {
    signal?.throwIfAborted();
    job.progress?.(++done, total);
  };
  signal?.throwIfAborted();
  const files = new Map<string, BookFile>();
  const keep = async (blob: Blob, kind: ManifestFileKind) => {
    const sha = await sha256(blob);
    files.set(sha, { kind, blob });
    return sha;
  };
  const picture = async (what: string, target: RenderTarget) => {
    const blob = await renders.picture(what, target);
    if (!blob) throw new BuildError('Une page du livre ne se rend pas.');
    signal?.throwIfAborted();
    return keep(blob, 'texture');
  };
  const texture = async (what: string): Promise<TextureRef> => {
    const spec = renders.spec(what, full);
    if (!spec) throw new BuildError('Une page du livre ne se rend pas.');
    const ref = { full: await picture(what, full), low: await picture(what, 'screen-low'), ...pictureSize(spec) };
    step();
    return ref;
  };
  const pages: TextureRef[] = [];
  for (const p of book.pages) pages.push(await texture(p.id));
  const spine = withSpine ? await texture(SPINE) : null;
  const endpaper = await texture(ENDPAPER);
  const sounds = new Map<string, string>();
  for (const s of book.sound.sounds) {
    const blob = await job.sound(s.assetId);
    if (!blob) throw new BuildError(`Le son « ${s.name} » manque.`);
    sounds.set(s.id, await keep(blob, 'audio'));
    step();
  }
  // What the reader takes of the binding: `binding` (its kind, a soft cover's finish); `cover`, the board's geometry,
  // null for both soft bindings; `textures.spine`, a hard or perfect bound book's spine (perfect bound: as wide as
  // `perfectSpineMm` of its interior pages, as long as the page), null for a stapled one; `textures.endpapers[0]`,
  // the endpapers' picture — a hard cover's board less its reveal; a soft cover's endpaper at the finished page's size
  // and ratio, laid edge to edge over the whole inside of each cover leaf, no rim of the outside showing.
  const content: Omit<BookManifest, 'build'> = {
    manifestVersion: MANIFEST_VERSION,
    title: book.title,
    author: book.author,
    lang: book.language,
    format: book.format,
    binding: book.binding,
    cover: isSoft(book) ? null : book.cover,
    sheets: sheetsOf(book),
    textures: { pages, spine, endpapers: [endpaper] },
    sound: manifestSound(
      book.sound,
      book.pages.map(p => p.id),
      s => sounds.get(s.id) ?? s.assetId,
    ),
    text: await texts(renders),
    presentation: book.presentation,
    preset: resolvePreset(DEFAULT, book.renderOverrides),
  };
  const draft: BookManifest = {
    ...content,
    build: { hash: '0'.repeat(64), extensionVersion: job.extensionVersion, date: job.now.toISOString() },
  };
  const manifest: BookManifest = {
    ...draft,
    build: { ...draft.build, hash: await bookBuildHash(draft, job.readerHash) },
  };
  const parsed = BookManifestSchema.safeParse(manifest);
  const issue = parsed.success
    ? manifestIssues(manifest)[0]
    : (({ path, message }) => `${path.join('.')} : ${message}`)(parsed.error.issues[0]!);
  if (issue) throw new BuildError(`Ce livre ne se fabrique pas (${issue}).`);
  let bytes = 0;
  for (const f of files.values()) bytes += f.blob.size;
  return { book, manifest, files, bytes };
}
