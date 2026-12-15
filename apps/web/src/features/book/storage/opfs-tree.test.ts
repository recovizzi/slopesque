// The OPFS's files while another panel changes them: a file removed between its listing (or its handle) and its
// reading is missing, never an error — the book still opens read only beside the panel writing it.
import { describe, expect, it } from 'vitest';
import { fakeOpfs } from './fake-opfs';
import { OpfsTree, type OpfsDir } from './opfs-tree';

async function folder() {
  const fs = fakeOpfs();
  const tree = await OpfsTree.open(fs.root, 's');
  await tree.write('b/x.json', new Blob(['xxxx']));
  await tree.write('b/y.json', new Blob(['yy']));
  const books = await fs.root.getDirectoryHandle('book');
  const b: OpfsDir = await (await books.getDirectoryHandle('s')).getDirectoryHandle('b');
  return { tree, b };
}

describe('OpfsTree beside another panel', () => {
  it('reads a file removed once its handle is taken as missing', async () => {
    const { tree, b } = await folder();
    const get = b.getFileHandle.bind(b);
    b.getFileHandle = async (name, o) => {
      const handle = await get(name, o);
      await b.removeEntry(name);
      return handle;
    };
    expect(await tree.read('b/x.json')).toBeNull();
    expect(await tree.remove('b/y.json')).toBe(0);
  });

  it('counts a folder whose file is removed while it is counted', async () => {
    const { tree, b } = await folder();
    expect(await tree.size('b')).toBe(6);
    const list = b.entries.bind(b);
    b.entries = async function* () {
      const all = [];
      for await (const e of list()) all.push(e);
      await b.removeEntry('x.json');
      yield* all;
    };
    expect(await tree.size('b')).toBe(2);
  });

  it('still fails on another error', async () => {
    const { tree, b } = await folder();
    const get = b.getFileHandle.bind(b);
    b.getFileHandle = async (name, o) => ({
      ...(await get(name, o)),
      getFile: () => Promise.reject(new DOMException('no', 'NotReadableError')),
    });
    await expect(tree.read('b/x.json')).rejects.toThrow('no');
  });
});
