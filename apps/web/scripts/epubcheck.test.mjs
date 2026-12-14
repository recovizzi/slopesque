import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { zipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import { checked, EPUBCHECK, epubcheck, install, jarPath, javaVersion } from './epubcheck.mjs';

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'epubcheck-'));

describe('EPUBCheck, pinned', () => {
  it('is one release, by its address and its checksum', () => {
    expect(EPUBCHECK.url).toBe(
      `https://github.com/w3c/epubcheck/releases/download/v${EPUBCHECK.version}/epubcheck-${EPUBCHECK.version}.zip`,
    );
    expect(EPUBCHECK.sha256).toMatch(/^[0-9a-f]{64}$/);
    expect(() => checked(new Uint8Array([1, 2, 3]))).toThrow(/empreinte inattendue/);
  });

  it('refuses a download that is not the pinned release, and writes nothing', async () => {
    const cache = tmp();
    const bytes = zipSync({ [`epubcheck-${EPUBCHECK.version}/epubcheck.jar`]: new Uint8Array([1]) });
    const download = async () => new Response(bytes);
    await expect(install({ cache, download })).rejects.toThrow(/empreinte/);
    expect(fs.readdirSync(cache)).toEqual([]);
    await expect(install({ cache, download: async () => new Response('', { status: 404 }) })).rejects.toThrow(/404/);
  });

  it('downloads nothing when the jar is there', async () => {
    const cache = tmp();
    fs.mkdirSync(path.dirname(jarPath(cache)), { recursive: true });
    fs.writeFileSync(jarPath(cache), '');
    const download = () => {
      throw new Error('downloaded');
    };
    expect(await install({ cache, download })).toBe(jarPath(cache));
  });

  it('knows whether Java is there', () => {
    expect(javaVersion(() => ({ error: new Error('ENOENT') }))).toBeNull();
    expect(javaVersion(() => ({ status: 0, stderr: 'openjdk version "21"\nmore', stdout: '' }))).toBe(
      'openjdk version "21"',
    );
  });

  it('keeps the errors and the fatals of its report, where they are', async () => {
    const report = {
      messages: [
        { severity: 'ERROR', ID: 'RSC-005', message: 'bad', locations: [{ path: 'EPUB/a.xhtml', line: 3 }] },
        { severity: 'WARNING', ID: 'OPF-1', message: 'meh', locations: [] },
        { severity: 'FATAL', ID: 'PKG-008', message: 'broken', locations: [] },
      ],
    };
    const run = async () => ({ error: null, stdout: `noise\n${JSON.stringify(report)}`, stderr: '' });
    expect(await epubcheck('x.jar', 'a.epub', run)).toEqual([
      'ERROR(RSC-005) EPUB/a.xhtml:3 bad',
      'FATAL(PKG-008) broken',
    ]);
    const silent = async () => ({ error: null, stdout: '', stderr: 'no' });
    await expect(epubcheck('x.jar', 'a.epub', silent)).rejects.toThrow(/ne répond pas/);
  });
});
