// A throwaway src/ tree for the tests of the guardrail scripts: `files` is { 'path/in/src': text }.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

/** Writes `files` under a temporary src/ and calls `fn(src, paths)`; the tree is removed afterwards. */
export function withSrc(files, fn) {
  const src = fs.mkdtempSync(path.join(os.tmpdir(), 'slopesque-src-'));
  try {
    for (const [f, text] of Object.entries(files)) {
      fs.mkdirSync(path.dirname(path.join(src, f)), { recursive: true });
      fs.writeFileSync(path.join(src, f), text);
    }
    return fn(src, Object.keys(files));
  } finally {
    fs.rmSync(src, { recursive: true, force: true });
  }
}
