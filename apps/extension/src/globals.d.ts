// What the extension keeps on the page's isolated-world global (one panel, one auto-injection per page).
export {};

declare global {
  /** The floating panel's API, created by panel() in panel-core.js. */
  var __slpPanel: { isOpen: () => boolean; open: () => void; close: () => void; toggle: () => void } | undefined;
  /** Set once panel-auto.js ran on this page. */
  var __slpAuto: boolean | undefined;
  /** A development build (`pnpm build`), not the published one: replaced at build time (tools/build.mjs). */
  const __SLP_DEV__: boolean;
}
