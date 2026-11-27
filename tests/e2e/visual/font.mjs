// The colour emoji font of the test browsers (Noto Color Emoji, downloaded once into tests/e2e/.cache/fonts/, git-ignored),
// given to a browser through fontconfig: the same emoji in every screenshot, whatever the host has. lib.mjs downloads
// it for the e2e suites; kit.mjs and the visual tool use it too, and download it when it is missing.
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '../../..');
const URL = 'https://raw.githubusercontent.com/googlefonts/noto-emoji/v2.047/fonts/NotoColorEmoji.ttf';

/** The environment of a browser that draws emoji with that font (undefined: not on Linux, or not downloaded). */
export async function fontEnv() {
  if (process.platform !== 'linux') return undefined;
  const dir = path.join(ROOT, 'tests/e2e/.cache/fonts'),
    file = path.join(dir, 'NotoColorEmoji.ttf');
  fs.mkdirSync(dir, { recursive: true });
  if (!fs.existsSync(file)) {
    try {
      const r = await fetch(URL);
      if (!r.ok) throw new Error(String(r.status));
      fs.writeFileSync(file, Buffer.from(await r.arrayBuffer()));
    } catch (e) {
      console.warn(`emoji font not downloaded (${e.message}): emoji drawn by the system`);
      return undefined;
    }
  }
  const conf = path.join(dir, 'fonts.conf');
  fs.writeFileSync(
    conf,
    `<?xml version="1.0"?><!DOCTYPE fontconfig SYSTEM "fonts.dtd"><fontconfig><include ignore_missing="yes">/etc/fonts/fonts.conf</include><dir>${dir}</dir><cachedir>${path.join(dir, 'cache')}</cachedir></fontconfig>`,
  );
  return { ...process.env, FONTCONFIG_FILE: conf };
}
