import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';

// Pins what the server sends: the declarations of src/protocol/** (views, events, results, message data), emitted
// in memory by the compiler. The wire schemas of the intents are pinned by protocol.test.ts; the runtime constants
// and schemas (`export declare const`) are left out here, so a refactor of a schema's construction leaves this
// snapshot alone. A diff of the snapshot is a change of what the server sends: review it like a protocol change and
// ask whether PROTOCOL_VERSION must rise (constants.ts). Snapshot: __snapshots__/protocol-views.test.ts.snap.
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

const emitDeclarations = (): Map<string, string> => {
  const config = ts.readConfigFile(resolve(root, 'tsconfig.json'), ts.sys.readFile);
  const parsed = ts.parseJsonConfigFileContent(config.config, ts.sys, root);
  const options: ts.CompilerOptions = {
    ...parsed.options,
    declaration: true,
    emitDeclarationOnly: true,
    noEmit: false,
    sourceMap: false,
  };
  const program = ts.createProgram(
    parsed.fileNames.filter(f => !f.endsWith('.test.ts')),
    options,
  );
  const out = new Map<string, string>();
  program.emit(undefined, (file, text) => out.set(file, text));
  return out;
};

/** The declarations of one file without its imports and its `export declare const` statements, by name (the module
 *  augmentations, nameless, by file): where a declaration lives is no part of what the server sends. */
const viewsOf = (file: string, text: string): [string, string][] => {
  const source = ts.createSourceFile('x.d.ts', text, ts.ScriptTarget.Latest, true);
  return source.statements
    .filter(s => !ts.isImportDeclaration(s) && !ts.isVariableStatement(s) && !ts.isExportDeclaration(s))
    .map(s => {
      const name = ts.isModuleDeclaration(s) ? undefined : (s as ts.DeclarationStatement).name?.getText(source);
      return [name ?? `${file} ${s.getText(source).split('\n')[0]}`, s.getText(source).replace(/\r\n/g, '\n')];
    });
};

describe('what the server sends', () => {
  it('has the pinned views, events and results', () => {
    const files = [...emitDeclarations()]
      .map(([file, text]) => [file.slice(file.indexOf('/protocol/') + 1), text] as const)
      .filter(([file]) => file.startsWith('protocol/') && file.endsWith('.d.ts'))
      .sort(([a], [b]) => (a < b ? -1 : 1));
    expect(files.length).toBeGreaterThan(10);
    const body = files
      .flatMap(([file, text]) => viewsOf(file, text))
      .sort(([a], [b]) => (a < b ? -1 : 1))
      .map(([, text]) => text)
      .join('\n\n');
    expect(body).toMatchSnapshot();
  }, 60_000); // the compiler type-checks the package
});
