// The review list of the Stickers et emoji app (openspec add-stickers-app, « Ajouter des images »): the files chosen,
// dropped or pasted, each read (its format, its size, whether it moves) and set as the open tab says (an emoji named
// after its file); then added one by one, in order — each one added leaves the list, each one refused keeps the
// server's reason (`failed`: tried again with the next « Ajouter »; a file that can't be a picture can't go, `error`).
// It lives in the component only: dropped when the connection goes, or when the app closes.
import { useEffect, useState } from 'react';
import { useStore } from '../../app/store';
import { suggestName } from '../../lib/emoji';
import { readPicture } from '../../lib/image-file';
import { addPending } from './actions';
import type { Pending } from './model';
import type { LibraryTab } from './open';

let nextKey = 0;
const forget = (list: readonly Pending[]) => list.forEach(p => URL.revokeObjectURL(p.url));

export function useReview(tab: LibraryTab, taken: readonly string[]) {
  const [list, setList] = useState<Pending[]>([]),
    [busy, setBusy] = useState(false),
    [reading, setReading] = useState(false);

  // the connection lost: the list is dropped (its files would have to be chosen again anyway once it is back)
  useEffect(
    () =>
      useStore.subscribe((s, old) => {
        if (s.conn !== 'ok' && old.conn === 'ok')
          setList(l => {
            forget(l);
            return [];
          });
      }),
    [],
  );

  /** Files come into the list (after those already there), each read first. */
  async function add(files: readonly File[]) {
    if (!files.length) return;
    setReading(true);
    const read = await Promise.all(files.map(readPicture));
    setReading(false);
    setList(old => {
      const names = [...taken, ...old.map(p => p.name)];
      const added = read.map(f => {
        const name = suggestName(f.file.name, names);
        names.push(name);
        return { ...f, key: ++nextKey, kind: tab, name, send: false, failed: '' };
      });
      return [...old, ...added];
    });
  }

  const update = (key: number, patch: Partial<Pick<Pending, 'kind' | 'name' | 'send'>>) =>
    setList(l => l.map(p => (p.key === key ? { ...p, ...patch, failed: '' } : p)));
  const drop = (key: number) =>
    setList(l => {
      forget(l.filter(p => p.key === key));
      return l.filter(p => p.key !== key);
    });
  const clear = () =>
    setList(l => {
      forget(l);
      return [];
    });

  /** Each file added in turn: true when the list is empty after it (all of them added). */
  async function submit() {
    setBusy(true);
    let left = 0;
    for (const p of list) {
      const error = await addPending(p);
      if (error) {
        left++;
        setList(l => l.map(x => (x.key === p.key ? { ...x, failed: error } : x)));
      } else drop(p.key);
    }
    setBusy(false);
    return left === 0;
  }

  return { list, busy, reading, add, update, drop, clear, submit };
}
export type Review = ReturnType<typeof useReview>;
