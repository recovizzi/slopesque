// EPUBCheck, the W3C's validator of EPUB files (Java), pinned by its version and the checksum of its release
// (openspec add-book-app, « EPUB validé dans la CI », T-253): downloaded once into node_modules/.cache/epubcheck/,
// checked, unzipped; then run on EPUB files, its messages read from its JSON report. The CI's EPUBCheck job installs it
// (`node apps/web/scripts/epubcheck.mjs install`, its folder cached by version) and runs it on the fixture books
// through the web's test features/book/export/epubcheck.test.ts (`EPUBCHECK=run`: never skipped there); without Java,
// a local `pnpm check` skips it and says so.
//   node scripts/epubcheck.mjs install           download and check the pinned release (nothing when it is there)
//   node scripts/epubcheck.mjs <file.epub>…      validate files: exit 1 on an error or a fatal
import { execFile, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { unzipSync } from 'fflate';

export const EPUBCHECK = {
  version: '5.4.0',
  url: 'https://github.com/w3c/epubcheck/releases/download/v5.4.0/epubcheck-5.4.0.zip',
  sha256: '33350c61038e71dfb3d45a76aed04bf5481e6d5500cb780f6e98db8bbd15a28c',
};

const ROOT = path.resolve(import.meta.dirname, '../../..');
export const CACHE = path.join(ROOT, 'node_modules/.cache/epubcheck');

/** The pinned jar's path (there or not). */
export const jarPath = (cache = CACHE) => path.join(cache, `epubcheck-${EPUBCHECK.version}`, 'epubcheck.jar');

/** Java's version line, or null when there is no Java. */
export function javaVersion(run = spawnSync) {
  const r = run('java', ['-version'], { encoding: 'utf8' });
  if (r.error || r.status !== 0) return null;
  return `${r.stderr ?? ''}${r.stdout ?? ''}`.split('\n')[0].trim() || 'java';
}

/** The release's bytes if they are the pinned ones; throws otherwise. */
export function checked(bytes, sha256 = EPUBCHECK.sha256) {
  const got = createHash('sha256').update(bytes).digest('hex');
  if (got !== sha256) throw new Error(`EPUBCheck ${EPUBCHECK.version} : empreinte inattendue (${got})`);
  return bytes;
}

/** The pinned release unzipped into `cache` (downloaded and checked when it is not there yet); its jar's path. */
export async function install({ cache = CACHE, download = fetch } = {}) {
  const jar = jarPath(cache);
  if (fs.existsSync(jar)) return jar;
  const r = await download(EPUBCHECK.url);
  if (!r.ok) throw new Error(`EPUBCheck ${EPUBCHECK.version} : téléchargement refusé (${r.status})`);
  const files = unzipSync(checked(new Uint8Array(await r.arrayBuffer())));
  for (const [name, bytes] of Object.entries(files)) {
    if (name.endsWith('/')) continue;
    const to = path.join(cache, name);
    if (!to.startsWith(cache + path.sep)) throw new Error(`EPUBCheck : chemin refusé (${name})`);
    fs.mkdirSync(path.dirname(to), { recursive: true });
    fs.writeFileSync(to, bytes);
  }
  if (!fs.existsSync(jar)) throw new Error(`EPUBCheck : ${path.relative(cache, jar)} absent de l'archive`);
  return jar;
}

/** Java run on `args`: its output, whatever its exit status (EPUBCheck exits 1 when it finds an error). */
const runJava = args =>
  new Promise(resolve =>
    execFile('java', args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }, (error, stdout, stderr) =>
      resolve({ error: error && typeof error.code !== 'number' ? error : null, stdout, stderr }),
    ),
  );

/** EPUBCheck's messages on `file` that are errors or fatals, as lines (`ERROR(RSC-005) EPUB/x.xhtml:3 …`). Several
 *  files may be checked at once (a Java each). */
export async function epubcheck(jar, file, run = runJava) {
  const r = await run(['-jar', jar, file, '--json', '-']);
  if (r.error) throw r.error;
  const start = r.stdout.indexOf('{');
  if (start < 0) throw new Error(`EPUBCheck ne répond pas :\n${r.stdout}${r.stderr}`);
  const report = JSON.parse(r.stdout.slice(start));
  return report.messages
    .filter(m => m.severity === 'ERROR' || m.severity === 'FATAL')
    .map(m => {
      const at = m.locations?.[0];
      const where = at ? ` ${at.path}:${at.line}` : '';
      return `${m.severity}(${m.ID})${where} ${m.message}`;
    });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [first, ...rest] = process.argv.slice(2);
  if (first === 'install') {
    console.log(`EPUBCheck ${EPUBCHECK.version} : ${path.relative(ROOT, await install())}`);
  } else if (first) {
    if (!javaVersion()) throw new Error("EPUBCheck : Java n'est pas installé.");
    const jar = await install();
    const files = [first, ...rest];
    const found = await Promise.all(files.map(f => epubcheck(jar, f)));
    files.forEach((f, i) =>
      console.log(`${found[i].length ? '✗' : '✓'} ${f}${found[i].map(p => `\n  ${p}`).join('')}`),
    );
    process.exitCode = found.some(p => p.length) ? 1 : 0;
  } else console.log('node scripts/epubcheck.mjs install | <file.epub>…');
}
