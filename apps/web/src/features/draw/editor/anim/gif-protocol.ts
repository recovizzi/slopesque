// The messages of the GIF worker (gif.worker.ts, design.md § 9 « Encoder »): sample frames for the common palette,
// then every frame in order (dithered or not), then the file; each message answered once (the page waits: one frame's
// pixels in flight).
export type GifRequest =
  | { id: number; kind: 'sample'; data: Uint8ClampedArray }
  | { id: number; kind: 'frame'; data: Uint8ClampedArray; w: number; h: number; ms: number; dither: boolean }
  | { id: number; kind: 'finish' };

export type GifResponse = { id: number; ok: true; bytes: Uint8Array | null } | { id: number; ok: false };
