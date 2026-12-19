// @ts-check
// The comments of a source file and the history found in them (shared by check-comments.mjs and its test).
// A comment describes the code as it is, never how it came to be: no task identifier, no round or wave, no milestone,
// no mockup repository, no « Moved from <file> ». Strings and code are never looked at, only comments.

/** The task-file prefixes of the project's backlog (`.ai-docs/tasks/<PREFIX>-<NNN>_*.md`). */
const TASK_PREFIXES = 'ADMIN|APPS|ARCH|CARTES|CHAT|DESIGN|DEV|EXT|JOUEURS|MEDIA|SON|TEST';

/** The history patterns: { rule, regex, why }; `notIn`: the paths where it is no history (card games: a round is a rule). */
export const RULES = [
  { rule: 'task-id', regex: new RegExp(`\\b(?:${TASK_PREFIXES})-\\d{3}\\b`), why: 'a task identifier' },
  { rule: 'audit-id', regex: /\bA4-\d+\b/, why: 'a quality-pass identifier' },
  {
    rule: 'round',
    regex: /\b(?:round|waves?) \d\b/i,
    why: 'a round or wave of work',
    notIn: /cards|tarot|holdem|coinche/,
  },
  // `F-`, `T-` and `D-` spec identifiers are allowed: they lead to a requirement in openspec/.
  { rule: 'round-id', regex: /\bR\d+[A-Z]?-\d+\b/, why: 'a quality-pass round identifier' },
  { rule: 'round-n', regex: /\brounds? r\d+\b/i, why: 'a round of work' },
  { rule: 'section-ref', regex: /§\s*\d/, why: 'a section number of a document' },
  {
    rule: 'task-number',
    regex: /\b(?:tasks?|tâches?) \d+\.\d+|\b(?:add|define|plan)-[a-z][\w-]*,? \(?\d+\.\d+/i,
    why: 'an openspec task number',
  },
  { rule: 'milestone', regex: /\bjalons?\b/i, why: 'a milestone of the plan' },
  { rule: 'mockup-repo', regex: /semicirculardisk|@scd\//i, why: 'the mockup repository' },
  {
    rule: 'date',
    regex: /\b20\d\d-\d\d-\d\d\b/,
    why: 'a date of the work',
    notIn: /^packages\/engines\/tools\//, // the duel measures are dated on purpose
  },
  {
    rule: 'moved-from',
    regex: /^\W*Moved from\b|\bmoved from [`'"(]?[\w.-]*(?:\/|\.(?:tsx?|mjs|js|css)\b)/i,
    why: 'where the code used to be',
  },
];

/**
 * The comments of a source text: [{ line, text }], one per `//` line, one per line of a block comment. A string
 * (' " `) hides what it holds; a regular expression literal is skipped; `//` or a quote in JSX text is no concern here:
 * a quote ends with its line.
 * @param {string} src
 * @param {boolean} css  CSS has block comments only
 */
export function commentsOf(src, css = false) {
  /** @type {{ line: number, text: string }[]} */
  const out = [];
  let i = 0,
    line = 1,
    prev = ''; // the last significant character, to tell a regular expression from a division
  const n = src.length;
  while (i < n) {
    const c = src[i],
      d = src[i + 1];
    if (c === '\n') {
      line++;
      i++;
    } else if (!css && c === '/' && d === '/') {
      let j = src.indexOf('\n', i);
      if (j < 0) j = n;
      out.push({ line, text: src.slice(i + 2, j) });
      i = j;
    } else if (c === '/' && d === '*') {
      let j = src.indexOf('*/', i + 2);
      j = j < 0 ? n : j;
      src
        .slice(i + 2, j)
        .split('\n')
        .forEach((text, k) => out.push({ line: line + k, text }));
      line += src.slice(i, j).split('\n').length - 1;
      i = j + 2;
    } else if (c === '"' || c === "'") {
      i++;
      while (i < n && src[i] !== c && src[i] !== '\n') i += src[i] === '\\' ? 2 : 1;
      if (src[i] === c) i++;
      prev = c;
    } else if (!css && c === '`') {
      i++;
      while (i < n && src[i] !== '`') {
        if (src[i] === '\n') line++;
        i += src[i] === '\\' ? 2 : 1;
      }
      i++;
      prev = c;
    } else if (!css && c === '/' && /[(,=:[!&|?{};]|^$/.test(prev)) {
      i++; // a regular expression literal
      let inClass = false;
      while (i < n && src[i] !== '\n' && (inClass || src[i] !== '/')) {
        if (src[i] === '[') inClass = true;
        else if (src[i] === ']') inClass = false;
        i += src[i] === '\\' ? 2 : 1;
      }
      i++;
      prev = '/';
    } else {
      if (!/\s/.test(c)) prev = c;
      i++;
    }
  }
  return out;
}

/**
 * The history found in the comments of `src`: [{ line, rule, why }]. `file` (relative path) lets a rule skip the
 * places where it is no history.
 * @param {string} file
 * @param {string} src
 */
export function historyIn(file, src) {
  /** @type {{ line: number, rule: string, why: string }[]} */
  const found = [];
  for (const { line, text } of commentsOf(src, file.endsWith('.css')))
    for (const r of RULES)
      if (r.regex.test(text) && !(r.notIn && r.notIn.test(file))) found.push({ line, rule: r.rule, why: r.why });
  return found;
}
