// The log's level (LOG_LEVEL, openspec: repo-and-secrets): read with the rest of the configuration, so that in
// development the repository's .env sets it, and a variable of the environment still wins over the file. The built
// server (dist/) is started in a folder of its own that stands for the repository (its pnpm-workspace.yaml, its .env).
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { loggerLevels } from '../src/config/env.js';
import { dbUp, freePort, START_MS } from './support/server.js';

const MAIN = fileURLToPath(new URL('../dist/main.js', import.meta.url));

/** The server started in `root` (LOG_LEVEL from the environment only when given) until its health answers: what it
 *  wrote meanwhile. */
async function startedLog(root: string, level?: string) {
  const port = await freePort(),
    url = `http://localhost:${port}`;
  const env: NodeJS.ProcessEnv = { ...process.env, PORT: String(port), PUBLIC_URL: url };
  delete env.LOG_LEVEL;
  if (level) env.LOG_LEVEL = level;
  const child = spawn(process.execPath, [MAIN], { cwd: root, env, stdio: ['ignore', 'pipe', 'pipe'] });
  let out = '';
  child.stdout.on('data', (b: Buffer) => (out += b.toString()));
  child.stderr.on('data', (b: Buffer) => (out += b.toString()));
  const gone = new Promise(res => child.once('exit', res));
  try {
    for (const deadline = Date.now() + START_MS; ; await new Promise(r => setTimeout(r, 100))) {
      if (child.exitCode !== null) throw new Error(`the server stopped before answering: ${out}`);
      if (Date.now() > deadline) throw new Error(`the server did not answer within ${START_MS} ms: ${out}`);
      if (
        await fetch(`${url}/api/health`).then(
          r => r.ok,
          () => false,
        )
      )
        break;
    }
    await new Promise(r => setTimeout(r, 200)); // its last lines after listening
    return out;
  } finally {
    child.kill();
    await gone;
  }
}

describe('LOG_LEVEL', () => {
  it('is that level and the more serious ones', () => {
    expect(loggerLevels('debug')).toEqual(['debug', 'log', 'warn', 'error']);
    expect(loggerLevels('info')).toEqual(['log', 'warn', 'error']);
    expect(loggerLevels('warn')).toEqual(['warn', 'error']);
    expect(loggerLevels('error')).toEqual(['error']);
  });

  describe.skipIf(!dbUp)('in development', () => {
    let root: string;
    beforeAll(() => {
      root = mkdtempSync(join(tmpdir(), 'slopesque-log-'));
      writeFileSync(join(root, 'pnpm-workspace.yaml'), '');
      writeFileSync(join(root, '.env'), 'LOG_LEVEL=warn\n');
    });
    afterAll(() => rmSync(root, { recursive: true, force: true }));

    it("is the .env's", async () => {
      expect(await startedLog(root)).not.toContain('prêt sur'); // an info line
    });
    it("is the environment's over the .env's", async () => {
      expect(await startedLog(root, 'info')).toContain('prêt sur');
    });
  });
});
