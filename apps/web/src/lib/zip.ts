// A zip written a file at a time (fflate's streaming `Zip`): the chunks go to `onChunk` as they come, so the caller
// decides where they are kept (an array, Blob parts) and the whole file is never one array. The one place outside
// features/book/storage/ and export/ that imports fflate (scripts/book-boundaries.mjs).
import { Zip, ZipDeflate, ZipPassThrough } from 'fflate';

export interface ZipWriter {
  /** The next file of the archive: `stored` as it is (already compressed bytes), else deflated. */
  add(path: string, bytes: Uint8Array, stored: boolean): void;
  /** Closes the archive (the last chunks come before it returns). */
  end(): void;
}

/** `level`: the deflate level of the files not stored; `mtime`: the date written for each file (default: now).
 *  A failure of fflate is thrown by the `add` or the `end` that follows it. */
export function zipWriter(onChunk: (chunk: Uint8Array) => void, o: { level: 6 | 9; mtime?: Date }): ZipWriter {
  let failure: Error | null = null;
  const zip = new Zip((err, data) => {
    if (err) failure = err;
    else onChunk(data);
  });
  return {
    add(path, bytes, stored) {
      const file = stored ? new ZipPassThrough(path) : new ZipDeflate(path, { level: o.level });
      if (o.mtime) file.mtime = o.mtime;
      zip.add(file);
      file.push(bytes, true);
      if (failure) throw failure;
    },
    end() {
      zip.end();
      if (failure) throw failure;
    },
  };
}
