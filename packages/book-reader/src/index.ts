// @slopesque/book-reader — the 3D book engine of « Ma Petite Histoire » (three.js, WebGL 2; no React, no zod). One
// engine for every host: the studio's preview and home animation (this ESM entry), the downloaded and published
// reader (the IIFE built from `standalone/`), the lab (`./lab`). The demo book (`./demo`) draws its own pictures.
//   book/         a book as the engine needs it, its manifest, its dimensions and spreads, its text
//   curl/         the page's curl (TypeScript and its GLSL copy, tested equal)
//   turns/        the leaves in motion; interaction/ the gestures' state machine; motion/ arrival and rotation
//   camera/       the framing and the zoom; textures/ the levels of detail; scene/ the three.js objects
//   engine/       the engine: its core loop, its surface (`BookEngine`), its test API
//   audio/        the book's sounds (`attachAudio`: a `BookAudio` on the engine's events, through the mixer its host
//                 gives), the sound control (`mountSoundControl`, plain DOM; its sheet `./control.css`)
export { BookEngine } from './engine/engine.js';
export type { EngineEvent, EngineOptions, EngineState, ScreenRect, TestApi, TestPoint } from './engine/types.js';
export { engineState } from './engine/test-api.js';
export type { BookSource, EngineBinding, EngineBook, Picture, PictureSize } from './book/source.js';
export { HARDCOVER, LOW_SIDE, lowSize } from './book/source.js';
export {
  dataUriBlob,
  ManifestError,
  MANIFEST_VERSIONS,
  manifestSource,
  readManifest,
  textureMode,
} from './book/manifest.js';
export {
  bookDims,
  coverBackSlot,
  pageOfPosition,
  positionOfPage,
  spreadSlots,
  spreadView,
  type BookDims,
  type SpreadView,
} from './book/layout.js';
export { spreadText } from './book/text.js';
export { DEFAULT_PRESET, resolvePreset } from './preset.js';
export { DICTIONARY, spreadLabel, word, type Lang, type Words } from './i18n.js';
export { QUALITY, type Quality } from './quality.js';
export { allTextures, pageKey, type Level, type TextureKey } from './textures/lod.js';
export { webgl2Available } from './support.js';
export { attachAudio, type AttachOptions } from './audio/attach.js';
export { BookAudio, DUCK_MS, FADE_MS, type AudioHost } from './audio/book-audio.js';
export { HOVER_MS, mountSoundControl, speakerLook, type SoundControl, type SoundTarget } from './audio/control.js';
export { onFirstGesture } from './audio/gesture.js';
export { RUSTLE, rustleBytes } from './audio/turn.js';
export type { AudioSnapshot } from './audio/types.js';
export { placeOf } from './engine/place.js';
