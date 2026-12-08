import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { FRAME_NAME_PREFIX } from './media-wire.js';
import { PANEL_CLOSE, PANEL_STATE } from './panel-wire.js';
import { intents } from './protocol/index.js';
import { youtubeMessage } from './youtube-player.js';

// The wire's naming convention (openspec: update-wire-names, design decision 2), checked on every name the protocol
// declares: the intents' names, the property names of their schemas and of every view, event and answer of
// src/protocol/** (read by the compiler's type checker), the Socket.IO channels, the room's and the Propositions'
// event types, and the extension's message types. A name outside the convention fails with its rule.

/** The domains of the intents (2.2): a singular noun, or an activity's or a game's catalogue key. */
export const DOMAINS = (
  'account activity cards chat coinche credit deck disk doc effect emoji gif holdem host kick media palmares photo ' +
  'poll profile proposal room score sticker table tarot vote wheel'
).split(' ');
/** The verbs (2.3): a closed list, one meaning each (written with its meaning in design.md). */
export const VERBS = (
  'act add announce answer ask bid call cast check choose continue create deal discard duplicate edit end export ' +
  'get give guess join leave list pass play post rate react remove rename renew reset search send set spin start ' +
  'swap'
).split(' ');
/** The words of three letters or fewer a field's name may hold: the abbreviations allowed (2.5: id, url, src, w, h,
 *  x, y, min, max) and short whole words. Any other short word reads as an abbreviation (`q`, `pts`, `seq`, `pic`) or
 *  a bare preposition (`of`): write it whole, or add a whole word here. */
const SHORT_WORDS = new Set(
  (
    'id url src w h x y min max act add all at bot by doc end gif hue ids in key me my new no now ok tie to top web ' +
    'won yes'
  ).split(' '),
);
/** Longer abbreviations and pronouns refused by name (2.5). */
const ABBREVIATIONS = new Set(['secs', 'pics', 'thumb', 'thumbs', 'msg', 'img', 'imgs', 'num', 'info', 'yours', 'cfg']);
/** The last words of a number that are plural yet no list (2.8: a unit). */
const UNITS = new Set(['bytes', 'seconds', 'points', 'ms']);
/** Frozen names (decision 6), kept whatever the rules: the card games' catalogue key `tdc` (a key, known to the
 *  players). */
const FROZEN_NAMES = new Set(['tdc']);
/** Frozen subtrees (decision 6), not walked: the card games' states and moves (the engines' vocabulary, sent as is),
 *  the rich document (Tiptap's names), the text ranges of the mentions (`at`, `len`). */
const FROZEN_FILES =
  /\/engines\/(dist|src)\/(tdc|tarot|holdem|coinche|deck)[./-]|\/shared\/src\/(rich-doc|mentions)\.ts$/;
/** In an intent's schema: the rich document (`doc`, Tiptap's names) and the card games' moves are frozen. */
const FROZEN_INTENT_FIELDS = new Set(['doc']);
const FROZEN_INTENTS = new Set(['holdem:act', 'coinche:bid', 'tarot:bid']);

/** The names that still break the convention, until their domain's rename (emptied by update-wire-names, phase B). */
const pending = (what: string, names: string) => names.split(' ').map(n => `${what} ${n}`);
const PENDING = new Set<string>([
  ...pending(
    'intent',
    'profile:update rooms:save account:find chat:history media:ticket chat:media chat:gif gif:trending ' +
      'gif:favorites disk:rules disk:next proposal:delete game:reset cards:bots cards:players tarot:tricks ' +
      'tarot:handful tarot:chelem holdem:rules coinche:say coinche:next coinche:target decks:list ' +
      'decks:create decks:rename decks:card decks:swap decks:back decks:names decks:duplicate decks:delete ' +
      'decks:ticket decks:room cards:look',
  ),
  ...pending('channel', 'fx'),
  ...pending(
    'field',
    'q pics players pic a b mentions others thumb images frames ends hasMore secs seq pts of humans yours',
  ),
  ...pending('message', 'slp-panel close ready state'),
  ...pending('frame', 'slp:'),
]);

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const words = (name: string) => name.split(/(?=[A-Z])/).map(w => w.toLowerCase());

/** Why a field's name breaks the convention (null: it follows it). */
function fieldProblem(name: string, number: boolean): string | null {
  if (FROZEN_NAMES.has(name)) return null;
  if (!/^[a-z][a-zA-Z0-9]*$/.test(name)) return 'camelCase (2.5)';
  if (/^(is|has|should|can)[A-Z]/.test(name)) return 'a boolean without is/has (2.6)';
  const parts = words(name);
  const short = parts.find(w => w.length <= 3 && !SHORT_WORDS.has(w));
  if (short !== undefined) return `abbreviation or bare word « ${short} » (2.5)`;
  const abbreviation = parts.find(w => ABBREVIATIONS.has(w));
  if (abbreviation !== undefined) return `abbreviation « ${abbreviation} » (2.5)`;
  if (number && name.endsWith('s') && !UNITS.has(parts.at(-1)!)) return 'a number named as a list (2.8)';
  return null;
}

// ------------------------------------------------------------------ the views, through the type checker
const program = () => {
  const config = ts.readConfigFile(resolve(root, 'tsconfig.json'), ts.sys.readFile);
  const parsed = ts.parseJsonConfigFileContent(config.config, ts.sys, root);
  return ts.createProgram(
    parsed.fileNames.filter(f => !f.endsWith('.test.ts')),
    parsed.options,
  );
};

interface Found {
  fields: Map<string, string>; // name → where it was first seen
  numbers: Map<string, string>; // the names seen with a number's type → where
  channels: string[];
  eventTypes: string[];
}

function walkViews(): Found {
  const p = program(),
    checker = p.getTypeChecker();
  const found: Found = { fields: new Map(), numbers: new Map(), channels: [], eventTypes: [] };
  const seen = new Set<ts.Type>();
  const frozen = (t: ts.Type) => {
    const symbol = t.aliasSymbol ?? t.getSymbol();
    return !!symbol?.declarations?.some(d => FROZEN_FILES.test(d.getSourceFile().fileName));
  };
  const builtIn = (t: ts.Type) =>
    !!t.getSymbol()?.declarations?.some(d => /\/typescript\/lib\//.test(d.getSourceFile().fileName));
  const isNumber = (t: ts.Type) => {
    const parts = (t.isUnion() ? t.types : [t]).filter(x => !(x.flags & (ts.TypeFlags.Null | ts.TypeFlags.Undefined)));
    return parts.length > 0 && parts.every(x => !!(x.flags & ts.TypeFlags.NumberLike));
  };
  const walk = (t: ts.Type, where: string, checkNames: boolean) => {
    if (seen.has(t) || frozen(t)) return;
    seen.add(t);
    if (t.isUnion() || t.isIntersection()) return t.types.forEach(x => walk(x, where, true));
    if (checker.isArrayType(t) || checker.isTupleType(t))
      return checker.getTypeArguments(t as ts.TypeReference).forEach(x => walk(x, where, true));
    if (!(t.flags & ts.TypeFlags.Object) || builtIn(t)) return;
    for (const info of checker.getIndexInfosOfType(t)) walk(info.type, where, true);
    for (const signature of t.getCallSignatures())
      for (const param of signature.getParameters()) walk(checker.getTypeOfSymbol(param), where, true);
    for (const prop of checker.getPropertiesOfType(t)) {
      const type = checker.getTypeOfSymbol(prop);
      if (checkNames) {
        if (!found.fields.has(prop.name)) found.fields.set(prop.name, `${where}.${prop.name}`);
        if (isNumber(type) && !found.numbers.has(prop.name)) found.numbers.set(prop.name, `${where}.${prop.name}`);
      }
      walk(type, `${where}.${prop.name}`, true);
    }
  };
  const literalTypes = (t: ts.Type) =>
    (t.isUnion() ? t.types : [t]).flatMap(member => {
      const type = member.getProperty('type');
      const value = type && checker.getTypeOfSymbol(type);
      return (value?.isUnion() ? value.types : value ? [value] : []).flatMap(v =>
        v.isStringLiteral() ? [v.value] : [],
      );
    });
  for (const file of p.getSourceFiles()) {
    const name = file.fileName;
    const protocol = /\/shared\/src\/protocol\//.test(name) && !name.endsWith('.test.ts');
    if (!protocol && !name.endsWith('/shared/src/server-events.ts')) continue;
    for (const statement of file.statements) {
      if (!ts.isInterfaceDeclaration(statement) && !ts.isTypeAliasDeclaration(statement)) continue;
      if (statement.typeParameters) continue;
      const declared = statement.name.text,
        type = checker.getTypeAtLocation(statement.name);
      if (declared === 'ServerEvents') found.channels.push(...checker.getPropertiesOfType(type).map(s => s.name));
      if (declared === 'RoomEvent' || declared === 'ProposalEvent') found.eventTypes.push(...literalTypes(type));
      // the answers' keys are the intents' names, the events' the channels': checked as such, their values walked
      const keyedByName = /Results$|^ServerEvents$|^CardGameViews$|^MessageDataOf$/.test(declared);
      walk(type, declared, !keyedByName);
    }
  }
  return found;
}

// ------------------------------------------------------------------ the intents' schemas
function intentFields() {
  const out: { name: string; where: string; number: boolean }[] = [];
  const walk = (schema: unknown, where: string) => {
    if (typeof schema !== 'object' || schema === null) return;
    const s = schema as Record<string, unknown>;
    for (const [name, value] of Object.entries((s.properties ?? {}) as Record<string, Record<string, unknown>>)) {
      if (FROZEN_INTENT_FIELDS.has(name)) continue;
      const types = [value.type, ...((value.anyOf as { type?: unknown }[] | undefined) ?? []).map(v => v.type)];
      const number = types.some(t => t === 'number' || t === 'integer');
      out.push({ name, where: `${where}.${name}`, number });
      walk(value, `${where}.${name}`);
    }
    for (const key of ['anyOf', 'oneOf', 'allOf', 'prefixItems'])
      if (Array.isArray(s[key])) (s[key] as unknown[]).forEach(v => walk(v, where));
    walk(s.items, where);
    if (typeof s.additionalProperties === 'object') walk(s.additionalProperties, where);
  };
  for (const [name, schema] of Object.entries(intents)) {
    if (FROZEN_INTENTS.has(name)) continue;
    walk(z.toJSONSchema(schema, { unrepresentable: 'any', io: 'input' }), name);
  }
  return out;
}

type Problem = [key: string, rule: string];

function intentNameProblems(): Problem[] {
  const all: Problem[] = [];
  for (const name of Object.keys(intents)) {
    const m = /^([a-z]+):([a-z]+)((?:-[a-z]+)*)$/.exec(name);
    if (!m) all.push([`intent ${name}`, 'domain:verb[-complement], lower case (2.1)']);
    else if (!DOMAINS.includes(m[1]!)) all.push([`intent ${name}`, `domain « ${m[1]} » not in the list (2.2)`]);
    else if (!VERBS.includes(m[2]!)) all.push([`intent ${name}`, `verb « ${m[2]} » not in the list (2.3)`]);
  }
  return all;
}

function intentFieldProblems(): Problem[] {
  const all = new Map<string, string>();
  for (const f of intentFields()) {
    const problem = fieldProblem(f.name, f.number);
    if (problem && !all.has(`field ${f.name}`)) all.set(`field ${f.name}`, `${problem} (${f.where})`);
  }
  return [...all];
}

let views: Found | undefined;
const viewsFound = () => (views ??= walkViews());

function viewFieldProblems(): Problem[] {
  const { fields, numbers } = viewsFound();
  const all: Problem[] = [];
  for (const [name, where] of fields) {
    const problem = fieldProblem(name, numbers.has(name));
    if (problem) all.push([`field ${name}`, `${problem} (${numbers.get(name) ?? where})`]);
  }
  return all;
}

function eventProblems(): Problem[] {
  const { channels, eventTypes } = viewsFound();
  const named = [...channels.map(c => ['channel', c] as const), ...eventTypes.map(t => ['event', t] as const)];
  return named.flatMap(([what, name]): Problem[] => {
    if (!/^[a-z]+(-[a-z]+)*$/.test(name)) return [[`${what} ${name}`, 'kebab-case, a noun (2.4)']];
    if (name.split('-').some(w => w.length <= 3 && !SHORT_WORDS.has(w)))
      return [[`${what} ${name}`, 'abbreviation (2.5)']];
    return [];
  });
}

function messageProblems(): Problem[] {
  const types = [
    PANEL_STATE,
    ...Object.values(PANEL_CLOSE),
    ...youtubeMessage.options.map(o => o.shape.type.value),
  ].filter((t): t is string => typeof t === 'string');
  const all: Problem[] = types
    .filter(t => !/^slp-[a-z]+(-[a-z]+)+$/.test(t))
    .map(t => [`message ${t}`, 'slp-<domain>-<name> (2.12)']);
  if (!/^slp-$/.test(FRAME_NAME_PREFIX)) all.push([`frame ${FRAME_NAME_PREFIX}`, 'slp- (2.12)']);
  return all;
}

/** The problems, each « name: rule (where) », less the pending ones. */
const open = (all: Problem[]) => all.filter(([k]) => !PENDING.has(k)).map(([k, rule]) => `${k}: ${rule}`);

describe('the wire names (update-wire-names)', () => {
  it('names each intent domain:verb[-complement], from the lists', () => {
    expect(open(intentNameProblems())).toEqual([]);
  });

  it("names each intent's fields by the convention", () => {
    expect(open(intentFieldProblems())).toEqual([]);
  });

  it('names each field of the views, events and answers by the convention', () => {
    expect(viewsFound().fields.size).toBeGreaterThan(200);
    expect(open(viewFieldProblems())).toEqual([]);
  }, 60_000); // the compiler type-checks the package

  it('names the channels and the event types in kebab-case, without « : »', () => {
    expect(viewsFound().channels).toContain('hello');
    expect(viewsFound().eventTypes).toContain('message-removed');
    expect(open(eventProblems())).toEqual([]);
  }, 60_000);

  it("names the extension's messages slp-<domain>-<name>", () => {
    expect(open(messageProblems())).toEqual([]);
  });

  it('keeps no pending name that conforms or is gone', () => {
    const found = new Set(
      [
        ...intentNameProblems(),
        ...intentFieldProblems(),
        ...viewFieldProblems(),
        ...eventProblems(),
        ...messageProblems(),
      ].map(([k]) => k),
    );
    expect([...PENDING].filter(k => !found.has(k))).toEqual([]);
  }, 60_000);
});
