// The types of epubcheck.mjs, for the web's tests that run it (features/book/export/epubcheck.test.ts).
export declare const EPUBCHECK: { version: string; url: string; sha256: string };
export declare const CACHE: string;
export declare function jarPath(cache?: string): string;
export declare function javaVersion(run?: unknown): string | null;
export declare function checked(bytes: Uint8Array, sha256?: string): Uint8Array;
export declare function install(options?: {
  cache?: string;
  download?: (url: string) => Promise<Response>;
}): Promise<string>;
export declare function epubcheck(jar: string, file: string, run?: unknown): Promise<string[]>;
