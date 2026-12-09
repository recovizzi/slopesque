// What vite.config.ts puts in at the build (its `define`): the extension's version (apps/extension/package.json) and
// whether it is the released one (SLOPESQUE_RELEASE=1) rather than « Slopesque (dev) ».
declare const __EXT_VERSION__: string;
declare const __RELEASE__: boolean;

interface ImportMetaEnv {
  /** The release's server (the repository's variable PUBLIC_URL), empty or unset in a local build. */
  readonly VITE_SERVER_URL?: string;
}
