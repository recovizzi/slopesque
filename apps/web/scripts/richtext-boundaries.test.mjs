import { describe, expect, it } from 'vitest';
import { richtextBoundaryProblems } from './richtext-boundaries.mjs';

const check = files => richtextBoundaryProblems(Object.keys(files), f => files[f]);

describe("the document editor's boundary", () => {
  it('accepts the rest of richtext/, the shell, the shared pickers and the library', () => {
    expect(
      check({
        'features/richtext/editor/DocEditor.tsx': [
          "import { useState } from 'react';",
          "import { blockReason } from '../model';",
          "import { openPreview } from '../reader/store';",
          "import type { UploadUsage } from '../../../app/upload';",
          "import { SuggestionList } from '../../pickers/Suggestions';",
          "import { openInDraw } from '../../draw/app/request';",
          "import { ScrollArea } from '../../../design';",
          "import { Footer } from './Footer';",
          "// import { RichTextApp } from '../app/RichTextApp';",
        ].join('\n'),
        'features/richtext/app/RichTextApp.tsx': "import { DocEditor } from '../editor/DocEditor';",
        'features/proposals/Write.tsx': "import { DocEditor } from '../richtext/editor';",
      }),
    ).toEqual([]);
  });
  it('refuses its hosts: the Texte riche app, the Propositions app and Ma Petite Histoire', () => {
    const p = check({
      'features/richtext/editor/DocEditor.tsx': [
        "import { draftMemory } from '../app/open';",
        "import type { X } from '../../proposals/model';",
        "export { y } from '../../proposals';",
        "import { BOOK_TEXT_PROFILE } from '../../book/page/profile';",
      ].join('\n'),
      'features/richtext/editor/sub/x.test.tsx': "const m = await import('../../app/RichTextApp');",
    });
    expect(p).toHaveLength(5);
    expect(p[0]).toMatch(/^features\/richtext\/editor\/DocEditor\.tsx:1: .*features\/richtext\/app\/open/);
    expect(p[1]).toMatch(/DocEditor\.tsx:2: .*features\/proposals\/model/);
    expect(p[2]).toMatch(/DocEditor\.tsx:3: .*imports features\/proposals:/);
    expect(p[3]).toMatch(
      /DocEditor\.tsx:4: .*features\/book\/page\/profile.*never imports a host \(features\/book\/\)/,
    );
    expect(p[4]).toMatch(/x\.test\.tsx:1: .*features\/richtext\/app\/RichTextApp/);
  });
  it('refuses the shell: the room comes through its room prop', () => {
    const p = check({
      'features/richtext/editor/room.ts': [
        "import { useStore } from '../../../app/store';",
        "import { usePlayers } from '../../../app/players';",
        "import type { UploadUsage } from '../../../app/upload';",
      ].join('\n'),
      'features/richtext/editor/DocEditor.test.tsx': "import { useStore } from '../../../app/store';",
    });
    expect(p).toHaveLength(2);
    expect(p[0]).toMatch(/room\.ts:1: .*app\/store: it reads the shell through its `room` prop/);
    expect(p[1]).toMatch(/room\.ts:2: .*app\/players/);
  });
  it('refuses what it may not import beyond the list', () => {
    const p = check({
      'features/richtext/editor/Insert.tsx': [
        "import { Chat } from '../../chat/Chat';",
        "import { GifPicker } from '../../pickers/gifs/GifPicker';",
      ].join('\n'),
    });
    expect(p).toHaveLength(1);
    expect(p[0]).toMatch(/Insert\.tsx:1: .*features\/chat\/Chat, outside what it may/);
  });
});

describe("the Texte riche's two entries", () => {
  it('accepts the entries, the lazy app, a test, and the folder itself', () => {
    expect(
      check({
        'features/proposals/Write.tsx': [
          "import { DocEditor } from '../richtext/editor';",
          "import { leaveReader } from '../richtext';",
        ].join('\n'),
        'features/apps/registry.ts': "const t = () => import('../richtext/app/RichTextApp');",
        'features/proposals/live.test.tsx': "const { closeReader } = await import('../richtext/reader/store');",
        'features/richtext/reader/store.ts': "import type { Draft } from '../model';",
        'features/richtext/richtext.css': '',
      }),
    ).toEqual([]);
  });
  it('refuses a file inside, from outside', () => {
    const p = check({
      'features/proposals/Write.tsx': "import { DocEditor } from '../richtext/editor/DocEditor';",
      'features/chat/docs/chat-reader.tsx': "import { useDocContext } from '../../richtext/useDocContext';",
      'app/App.tsx': "import { DocReaderHost } from '../features/richtext/reader/DocReader';",
    });
    expect(p).toHaveLength(3);
    expect(p[0]).toMatch(/^features\/proposals\/Write\.tsx:1: imports \.\.\/richtext\/editor\/DocEditor inside/);
    expect(p[2]).toMatch(/App\.tsx:1: .*features\/richtext\/reader\/DocReader/);
  });
});
