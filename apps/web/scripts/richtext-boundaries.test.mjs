import { describe, expect, it } from 'vitest';
import { richtextBoundaryProblems } from './richtext-boundaries.mjs';

const check = files => richtextBoundaryProblems(Object.keys(files), f => files[f]);

describe("the document editor's boundary", () => {
  it('accepts the rest of richtext/, the shell, the chat and the library', () => {
    expect(
      check({
        'features/richtext/editor/DocEditor.tsx': [
          "import { useState } from 'react';",
          "import { blockReason } from '../model';",
          "import { openPreview } from '../reader/store';",
          "import { useStore } from '../../../app/store';",
          "import { SuggestionList } from '../../chat/composer/Suggestions';",
          "import { ScrollArea } from '../../../design';",
          "import { Footer } from './Footer';",
          "// import { RichTextApp } from '../app/RichTextApp';",
        ].join('\n'),
        'features/richtext/app/RichTextApp.tsx': "import { DocEditor } from '../editor/DocEditor';",
        'features/proposals/Write.tsx': "import { DocEditor } from '../richtext/editor/DocEditor';",
      }),
    ).toEqual([]);
  });
  it('refuses its hosts: the Texte riche app and the Propositions app', () => {
    const p = check({
      'features/richtext/editor/DocEditor.tsx': [
        "import { draftMemory } from '../app/open';",
        "import type { X } from '../../proposals/model';",
        "export { y } from '../../proposals';",
      ].join('\n'),
      'features/richtext/editor/sub/x.test.tsx': "const m = await import('../../app/RichTextApp');",
    });
    expect(p).toHaveLength(4);
    expect(p[0]).toMatch(/^features\/richtext\/editor\/DocEditor\.tsx:1: .*features\/richtext\/app\/open/);
    expect(p[1]).toMatch(/DocEditor\.tsx:2: .*features\/proposals\/model/);
    expect(p[2]).toMatch(/DocEditor\.tsx:3: .*imports features\/proposals:/);
    expect(p[3]).toMatch(/x\.test\.tsx:1: .*features\/richtext\/app\/RichTextApp/);
  });
});
