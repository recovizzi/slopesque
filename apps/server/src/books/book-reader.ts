// The reader the server serves (D-07, D-11, T-192): built once in the server's image (the package
// `@slopesque/book-reader`, its `dist/`: `reader.iife.js`, `reader.css`, `reader.json { hash, manifestVersions:
// [min, max] }` and its fonts), read at start, never sent by a player. BOOKS_READER_DIR names another folder (the tests'
// small reader). Without a reader the server publishes nothing (« Publication indisponible pour le moment. ») and says
// why at start; the rest runs.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Inject, Injectable, Logger } from '@nestjs/common';
import { z } from 'zod';
import { MANIFEST_VERSION } from '@slopesque/book';
import { ENV, type Env } from '../config/config.module.js';

const ReaderJson = z.object({
  hash: z.string().regex(/^[\w-]{1,64}$/),
  manifestVersions: z.tuple([z.number().int().min(1), z.number().int().min(1)]),
});

/** A file of the reader as served under `/_/`. */
export interface ReaderFile {
  body: Buffer;
  type: string;
}
export interface ReaderBuild {
  hash: string;
  /** The manifest versions this server publishes: the reader's range, within what its schema validates. */
  versions: { min: number; max: number };
  /** Served under `/_/<name>`: the code and the style sheet under their hashed names, the fonts by their own. */
  files: Map<string, ReaderFile>;
  script: string;
  style: string;
}

/** The folder of an installed package, found as Node finds it (from this file up), or null. */
function packageDir(name: string): string | null {
  for (let d = dirname(fileURLToPath(import.meta.url)); ; d = dirname(d)) {
    if (existsSync(join(d, 'node_modules', name, 'package.json'))) return join(d, 'node_modules', name);
    if (dirname(d) === d) return null;
  }
}

/** The reader built in `dir`, or why there is none. */
export function readReader(dir: string): ReaderBuild | string {
  const json = join(dir, 'reader.json'),
    code = join(dir, 'reader.iife.js'),
    css = join(dir, 'reader.css');
  if (![json, code, css].every(f => existsSync(f))) return `lecteur absent (${dir})`;
  let read: unknown;
  try {
    read = JSON.parse(readFileSync(json, 'utf8'));
  } catch {
    read = null;
  }
  const r = ReaderJson.safeParse(read);
  if (!r.success) return `reader.json illisible (${dir})`;
  const {
    hash,
    manifestVersions: [min, max],
  } = r.data;
  const script = `reader-${hash}.js`,
    style = `reader-${hash}.css`;
  const files = new Map<string, ReaderFile>([
    [script, { body: readFileSync(code), type: 'text/javascript; charset=utf-8' }],
    [style, { body: readFileSync(css), type: 'text/css; charset=utf-8' }],
  ]);
  for (const f of readdirSync(dir).filter(f => /^[\w.-]+\.woff2$/.test(f)))
    files.set(f, { body: readFileSync(join(dir, f)), type: 'font/woff2' });
  return { hash, versions: { min, max: Math.min(max, MANIFEST_VERSION) }, files, script, style };
}

@Injectable()
export class BookReader {
  private readonly log = new Logger('Livres');
  /** The reader, or null: no book is published nor served. */
  readonly build: ReaderBuild | null;

  constructor(@Inject(ENV) env: Env) {
    const dir = env.BOOKS_READER_DIR ?? packageDir('@slopesque/book-reader');
    const r = dir
      ? readReader(join(dir, env.BOOKS_READER_DIR ? '' : 'dist'))
      : 'lecteur absent (@slopesque/book-reader)';
    this.build = typeof r === 'string' ? null : r;
    if (typeof r === 'string' && env.BOOKS_PUBLIC_URL !== null)
      this.log.warn(`${r} : publication des livres indisponible`);
  }
}
