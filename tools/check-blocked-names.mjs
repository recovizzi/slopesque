// @ts-check
// No served file named like a tracker (run by `pnpm lint:tools`, so by `pnpm check`): see blocked-names.mjs. Reads the
// files git knows of the whole repository.
// Usage, from the repository root: node tools/check-blocked-names.mjs
import { execFileSync } from 'node:child_process';
import { blockedName } from './blocked-names.mjs';

const files = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], { encoding: 'utf8' })
  .split('\n')
  .filter(f => /\.(ts|tsx|mts|js|jsx|mjs|css|json)$/.test(f));
const errors = files.flatMap(f => {
  const why = blockedName(f);
  return why ? [`${f}: an ad blocker refuses it for ${why}: rename it`] : [];
});
if (errors.length) {
  console.error(errors.map(e => `✗ ${e}`).join('\n'));
  process.exit(1);
}
console.log(`✓ blocked names: ${files.length} files, none named like a tracker`);
