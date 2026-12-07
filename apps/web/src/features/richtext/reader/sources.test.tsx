// @vitest-environment happy-dom
// The reader's sources (openspec add-proposals-app, design decision 2): a feature registers its source once, the
// reader opens one of its documents by its key — the source renders it (its document, its head, its actions) in a
// ReaderFrame —, starts afresh for another key, renders nothing for a source not registered, and fades out then
// closes as before.
import type { RichDoc } from '@slopesque/shared';
import { act, cleanup, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { useStore } from '../../../app/store';
import { DocReaderHost } from './DocReader';
import { ReaderFrame } from './ReaderFrame';
import { closeReader, leaveReader, openReader, registerReaderSource, useDocReader } from './store';
import { account } from '../../../testing/room';

declare module './store' {
  interface ReaderKeys {
    note: number;
    missing: string;
  }
}

const doc = (title: string): RichDoc => ({
  v: 1,
  title,
  content: [{ type: 'paragraph', attrs: { align: null }, content: [{ type: 'text', text: 'Corps', marks: [] }] }],
});

/** A note's reader, with a state of its own (a counter): it starts afresh for another note. */
function NoteReader({ n, leaving }: { n: number; leaving: boolean }) {
  const [clicks, setClicks] = useState(0);
  return (
    <ReaderFrame
      label={`Note ${n}`}
      leaving={leaving}
      doc={doc(`Note ${n}`)}
      pictures={{}}
      from={null}
      head={<span>Tête {n}</span>}
      foot={<button onClick={() => setClicks(clicks + 1)}>Cliqué {clicks}</button>}
    />
  );
}
const seen: [number, boolean][] = [];
registerReaderSource('note', {
  render: (n, leaving) => {
    seen.push([n, leaving]);
    return <NoteReader n={n} leaving={leaving} />;
  },
});

beforeEach(() => {
  seen.length = 0;
  useStore.setState({ account: account({ id: 'lea', name: 'Léa' }) });
});
afterEach(() => {
  cleanup();
  closeReader();
  useStore.setState({ account: null });
});

test('a document of a source: its key resolved by the source, its head, its document, its actions', () => {
  render(<DocReaderHost />);
  expect(document.querySelector('.rt-reader')).toBeNull();
  act(() => openReader('note', 7));
  expect(useDocReader.getState().target).toEqual({ kind: 'read', source: 'note', key: 7 });
  expect(seen).toEqual([[7, false]]);
  const reader = document.querySelector('.rt-reader')!;
  expect(reader.textContent).toContain('Tête 7');
  expect(reader.querySelector('.rt-title')!.textContent).toBe('Note 7');
  act(() => screen.getByRole('button', { name: 'Cliqué 0' }).click());
  expect(screen.getByRole('button', { name: 'Cliqué 1' })).toBeTruthy();
  act(() => openReader('note', 8)); // another document: afresh
  expect(document.querySelector('.rt-reader .rt-title')!.textContent).toBe('Note 8');
  expect(screen.getByRole('button', { name: 'Cliqué 0' })).toBeTruthy();
  act(() => leaveReader());
  expect(seen.at(-1)).toEqual([8, true]);
  act(() => closeReader());
  expect(document.querySelector('.rt-reader')).toBeNull();
});

test('a source not registered: nothing shown', () => {
  render(<DocReaderHost />);
  act(() => openReader('missing', 'x'));
  expect(useDocReader.getState().target).toMatchObject({ kind: 'read', source: 'missing' });
  expect(document.querySelector('.rt-reader')).toBeNull();
});
