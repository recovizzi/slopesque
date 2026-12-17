// The book's sounds in the panel: import and compression to MP3 (`encode.ts`: decoded here, LAME in WebAssembly in a
// worker of its own, `lame/` its `.wasm` and licence), the output the reader's audio plays through, the header player's
// source and the one-book-sound-at-a-time rule (`source.ts`, `useBookSound`), listening to one sound (`listen.ts`), and
// to a file before it is imported (`file-player.ts`).
export {
  AMBIANCE_MIN_S,
  decodeSound,
  ENCODER_LICENCE_URL,
  encodeSound,
  estimateBytes,
  guessKind,
  MAX_SOUND_S,
  SOUND_KBPS,
  SOUND_RATE,
  SoundRefused,
  type DecodedSound,
  type EncodeOptions,
  type SoundQuality,
} from './encode';
export { bookOutput } from './output';
export { APP_NAME, BOOK_OWNER, bookSource, type BookSource, type BookSoundPlayer } from './source';
export { listenTo, type Listening } from './listen';
export { useFilePlayer, type FilePlayer } from './file-player';
export { listenDetail, previewDetail, useBookSound } from './use-book-sound';
