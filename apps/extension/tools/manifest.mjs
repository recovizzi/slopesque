// @ts-check
// The extension's manifest (tools/build.mjs writes it; test/manifest.test.js reads it): one object for Chrome, Edge and
// Brave — Firefox's copy only changes the background's key.
import { MUTE_COMMAND } from '@slopesque/shared/media-wire';
import { ALL_SITES, TOGGLE_COMMAND } from '@slopesque/shared/panel-wire';

/** The extension pages' policy: WebAssembly may compile, `eval` may not. */
export const EXTENSION_CSP = "script-src 'self' 'wasm-unsafe-eval'; object-src 'self'";

/** @param {{ name: string, version: string, description: string, release: boolean }} o */
export function extensionManifest({ name, version, description, release }) {
  return {
    manifest_version: 3,
    name,
    version,
    description,
    icons: { 16: 'icons/16.png', 32: 'icons/32.png', 48: 'icons/48.png', 128: 'icons/128.png' },
    // no default_popup: the icon injects the floating panel (background.js → panel.js), the popup only as a fallback
    action: { default_title: name, default_icon: { 16: 'icons/16.png', 32: 'icons/32.png' } },
    background: { service_worker: 'background.js' },
    // explicit: Firefox's MV3 default adds upgrade-insecure-requests, which would block a server without TLS (decision 15);
    // 'wasm-unsafe-eval' compiles Ma Petite Histoire's MP3 encoder (LAME's own .wasm, app/lame/: add-book-app, design.md
    // decision 11; AMO-REVIEW.md) — no install warning, never 'unsafe-eval'
    content_security_policy: { extension_pages: EXTENSION_CSP },
    // alarms: the icon's badge, counted every 30 s while the panel is closed (no install warning, Chrome nor Firefox);
    // declarativeNetRequestWithHostAccess: the session rule that lets a site refusing frames show in the Navigateur's own
    // frame (apps/web features/browser/bypass.ts; add-browser-app, design.md decision 4) — no warning (Chrome nor
    // Firefox, where it can't be optional), it acts only on the sites given by optional_host_permissions
    // unlimitedStorage: Ma Petite Histoire's books (pictures, sounds) are kept in the extension's own storage, without
    // the origin's quota nor its eviction (add-book-app, book-storage) — no install warning
    permissions: [
      'storage',
      'activeTab',
      'scripting',
      'alarms',
      'declarativeNetRequestWithHostAccess',
      'unlimitedStorage',
    ],
    // the Navigateur app follows the address of the site it frames and sees a site refuse the frame (openspec:
    // add-browser-app, design.md decisions 3 and 4): asked at its first use, from a click — no warning at install
    // (Chrome and Firefox MV3 both take webNavigation as an optional permission); downloads: Ma Petite Histoire's
    // automatic backups written over Téléchargements/Ma Petite Histoire/<slug>.mph, asked as the player turns them on
    optional_permissions: ['webNavigation', 'downloads'],
    // the shortcut (changed in the browser's shortcuts page; Firefox: in the Extension tab too); « Couper le son », no
    // default key (the user picks one: add-sound-player)
    commands: {
      [TOGGLE_COMMAND]: { suggested_key: { default: 'Alt+Shift+S' }, description: `Ouvrir ou fermer ${name}` },
      [MUTE_COMMAND]: { description: `Couper le son de ${name}` },
    },
    // asked when « Rester ouvert sur toutes les pages » is turned on (panel-persistence), and by the Navigateur's own card
    // or « Afficher quand même », apart from its tracking (its frame shown even by a site refusing frames; add-browser-app,
    // design.md decision 12); given, the sound's scripts are registered at runtime (background.js → media-scripts.js;
    // add-sound-player): never static content_scripts, which would make this access required
    optional_host_permissions: ALL_SITES,
    web_accessible_resources: [{ resources: ['app/*'], matches: ['<all_urls>'] }], // framed by the panel
    browser_specific_settings: {
      gecko: {
        id: release ? 'slopesque@recovizzi' : 'slopesque-dev@recovizzi',
        // location.ancestorOrigins, the gate of the sound's scripts (add-sound-player, design.md decision 2)
        strict_min_version: '148.0',
        data_collection_permissions: { required: ['none'] },
      },
    },
  };
}
