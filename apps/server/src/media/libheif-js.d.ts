// The part of libheif-js (libheif and libde265 in WebAssembly, LGPL-3.0) that media/decode.ts uses: its own typings
// describe the C functions, not this JavaScript wrapper.
declare module 'libheif-js/wasm-bundle.js' {
  interface HeifImage {
    get_width(): number;
    get_height(): number;
    is_primary(): boolean;
    display(
      target: { data: Uint8ClampedArray; width: number; height: number },
      done: (result: { data: Uint8ClampedArray } | null) => void,
    ): void;
    free(): void;
  }
  const libheif: {
    HeifDecoder: new () => { decode(data: Uint8Array): HeifImage[]; decoder: { delete(): void } };
  };
  export default libheif;
}
