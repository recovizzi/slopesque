// The messages of the decoding worker (decode.worker.ts, design.md § 9 « Décoder »): an animated file in, its size,
// its pictures' delays and the pictures asked for out, already composed by the browser (a GIF's disposal done).
export interface DecodeRequest {
  id: number;
  blob: Blob;
  /** The file's type: image/gif, image/webp, image/png. */
  type: string;
  /** The size the pictures are given at (null: their own). */
  size: { w: number; h: number } | null;
  /** The pictures wanted, by index in the file (null: none, only the file's figures — a probe). */
  indices: readonly number[] | null;
}

/** An animated file's figures: one picture's size, how many, each one's delay (ms, as read). */
export interface DecodedInfo {
  w: number;
  h: number;
  count: number;
  delays: number[];
}

export type DecodeFailure = 'unsupported' | 'unreadable';

export type DecodeResponse =
  | { id: number; ok: true; info: DecodedInfo; indices: number[]; frames: ImageBitmap[] }
  | { id: number; ok: false; error: DecodeFailure };
