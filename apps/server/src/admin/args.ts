// The command line: `<command> [args] [--flag [value]]` (--yes never takes a value).
import { createInterface } from 'node:readline/promises';
import type { Flags } from './context.js';

export function parseArgs(argv: string[]) {
  const [command, ...rest] = argv;
  const flags: Flags = {},
    args: string[] = [];
  for (let i = 0; i < rest.length; i++) {
    const a = rest[i]!;
    if (a.startsWith('--')) {
      const next = rest[i + 1];
      if (next && !next.startsWith('--') && a !== '--yes') {
        flags[a.slice(2)] = next;
        i++;
      } else flags[a.slice(2)] = true;
    } else args.push(a);
  }
  const str = (k: string) => (typeof flags[k] === 'string' ? (flags[k] as string) : undefined);
  return { command, flags, args, str };
}

/** Asks for confirmation (always yes with --yes; refused without a terminal). */
export async function confirm(flags: Flags, question: string) {
  if (flags.yes) return true;
  if (!process.stdin.isTTY) {
    console.error('Confirmation impossible sans terminal : ajoute --yes.');
    return false;
  }
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  const answer = (await rl.question(`${question} Taper « oui » pour confirmer : `)).trim().toLowerCase();
  rl.close();
  return answer === 'oui';
}
