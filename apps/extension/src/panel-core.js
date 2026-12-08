// @ts-check
// The floating panel (openspec: extension-shell, panel-persistence): it frames app/index.html?embed (the web app, with
// the extension's APIs) in a rounded card with an outer shadow, resizable by its bottom corners (size kept in
// chrome.storage.local.panelSize). Shared by panel.js (the icon, the shortcut) and panel-auto.js (« Rester ouvert sur
// toutes les pages »): one panel per page, in the extension's isolated world.
// Kept alive by its sound (openspec keep-panel-alive): the app says what its player holds
// (`{ type: 'slp-panel-media' }`); closed while it holds a source, the panel is hidden (display:none: nothing on
// screen, the keyboard and the clicks back to the page) instead of unloaded, for as long as the rule says (panelLife,
// @slopesque/shared/panel-wire), and shown again as it was by the next open. Hidden or shown again, the app and the
// service worker (the note on the icon) are told over the extension's messaging, which no page can write.
/* global __SLP_DEV__ -- replaced at build time (tools/build.mjs), declared in globals.d.ts */
import {
  DEV_KEEP_ALIVE_KEY,
  KEEP_ALIVE_MS,
  PANEL_PARAM,
  PANEL_STATE,
  STORAGE_KEYS,
  isPanelClose,
  isPanelMediaMessage,
  panelLife,
} from '@slopesque/shared/panel-wire';
import { dragBox, fitBox, initialBox, keptSize } from './panel-box.js';

/**
 * @typedef {{ el: HTMLElement, frame: HTMLIFrameElement, id: string, kept: boolean,
 *   life: ReturnType<typeof panelLife>, place: () => void }} Host
 */

export function panel() {
  if (globalThis.__slpPanel) return globalThis.__slpPanel;
  /** @type {Host | null} */
  let host = null;
  let keepMs = KEEP_ALIVE_MS;
  // open as soon as asked (the card is added to the page a moment later, once its size is read): isOpen() must say so
  // at once; a hidden panel is not open (the icon and the shortcut show it again)
  /** @type {NonNullable<typeof globalThis.__slpPanel>} */
  const api = (globalThis.__slpPanel = {
    isOpen: () => host?.life.life === 'open',
    open,
    close: () => host?.life.close(),
    toggle: () => (api.isOpen() ? api.close() : open()),
  });
  // the app asks to close (✕, Échap): closed here, and on every page when the panel follows the pages; it says what its
  // player holds (only from our frame: a page can't write as it)
  addEventListener('message', e => {
    if (!host || e.source !== host.frame.contentWindow) return;
    if (isPanelClose(e.data)) {
      api.close();
      chrome.storage.local.set({ [STORAGE_KEYS.open]: false });
    } else if (isPanelMediaMessage(e.data)) host.life.setMedia(e.data.media);
  });
  return api;

  function open() {
    // the e2e's shorter delay, in development builds only (the branch is not in the published extension)
    if (__SLP_DEV__)
      chrome.storage.local.get({ [DEV_KEEP_ALIVE_KEY]: null }, got => {
        const ms = got[DEV_KEEP_ALIVE_KEY];
        keepMs = typeof ms === 'number' && ms > 0 ? ms : KEEP_ALIVE_MS;
      });
    if (host) host.life.open();
    else create();
  }

  function create() {
    const viewW = () => document.documentElement.clientWidth || innerWidth,
      view = () => ({ w: viewW(), h: innerHeight });
    const { el, card, frame, grips } = buildCard();
    let box = initialBox(viewW());
    /** @type {Host} */
    const me = {
      el,
      frame,
      id: [...crypto.getRandomValues(new Uint8Array(8))].map(b => b.toString(16).padStart(2, '0')).join(''),
      kept: false,
      life: panelLife({ onChange: life => lived(me, life), delay: () => keepMs }),
      // hidden: display none (only it gives the keyboard back to the page), the rest kept for its return
      place: () => {
        box = fitBox(box, view());
        el.style.cssText = `all: initial !important; position: fixed !important; z-index: 2147483647 !important;
      display: ${me.kept ? 'none' : 'block'} !important; left: ${box.x}px !important; top: ${box.y}px !important;
      width: ${box.w}px !important; height: ${box.h}px !important;`;
      },
    };
    host = me;
    addEventListener('resize', me.place);
    resizable(grips, card, {
      get: () => box,
      set: next => {
        box = next;
        me.place();
      },
      viewW,
    });

    frame.addEventListener('load', () => frame.focus(), { once: true });
    frame.src = chrome.runtime.getURL(`app/index.html?embed&${PANEL_PARAM}=${me.id}`);
    // shown at the size kept from last time, not resized after (the layout would jump)
    chrome.storage.local.get(
      { panelSize: null },
      (/** @type {{ panelSize: { w: number, h: number } | null }} */ { panelSize }) => {
        if (panelSize) box = keptSize(box, panelSize);
        me.place();
        if (host !== me) return;
        document.documentElement.append(el);
        // taken off the page by the page itself: forgotten
        new MutationObserver((_, mo) => {
          if (el.isConnected) return;
          mo.disconnect();
          if (host === me) lived(me, 'closed');
        }).observe(document.documentElement, { childList: true });
      },
    );
  }

  /** A panel's new life: hidden, shown again, or unloaded.
   *  @param {Host} h @param {import('@slopesque/shared/panel-wire').PanelLife} life */
  function lived(h, life) {
    const was = h.kept;
    h.kept = life === 'kept';
    if (life !== 'closed') {
      h.place(); // hidden, or shown where it was (the page's window may have changed meanwhile)
      if (h.kept) h.frame.blur();
      else h.frame.focus();
    } else {
      removeEventListener('resize', h.place);
      h.el.remove();
      if (host === h) host = null;
    }
    // the app (hidden: as closed) and the service worker (the note on the icon) told
    if (was !== h.kept) chrome.runtime.sendMessage({ type: PANEL_STATE, panel: h.id, kept: h.kept }).catch(() => {});
  }
}

/** The panel's element: in a closed shadow root, the rounded card framing the app and its two bottom corner grips. */
function buildCard() {
  const el = document.createElement('slp-panel');
  const shadow = el.attachShadow({ mode: 'closed' });
  const style = document.createElement('style');
  style.textContent = `
  .card { position: absolute; inset: 0; border-radius: 14px; overflow: hidden; background: Canvas;
    box-shadow: 0 0 0 1px rgb(128 128 128 / .3), 0 2px 6px rgb(0 0 0 / .12), 0 16px 40px rgb(0 0 0 / .28); }
  iframe { display: block; width: 100%; height: 100%; border: 0; }
  .grip { position: absolute; bottom: 0; width: 16px; height: 16px; cursor: nesw-resize; left: 0; z-index: 1; }
  .grip::after { content: ""; position: absolute; inset: 2px; opacity: .5;
    background: linear-gradient(45deg, transparent 0 45%, #8c959f 45% 52%, transparent 52% 65%, #8c959f 65% 72%, transparent 72%); }
  .grip:hover::after { opacity: 1; }
  .grip-r { left: auto; right: 0; cursor: nwse-resize; }
  .grip-r::after { transform: scaleX(-1); }
  .busy iframe { pointer-events: none; }
  `;
  const card = document.createElement('div'),
    frame = document.createElement('iframe');
  card.className = 'card';
  // fullscreen, autoplay and encrypted-media delegated: without them no frame inside the panel (a YouTube player, the
  // Navigateur's site) may take the screen, be resumed by the header's player once started alone, nor play a
  // protected (DRM) title — requestMediaKeySystemAccess refused (add-sound-player); a frame policy, no permission
  frame.allow = 'clipboard-write; fullscreen; autoplay; encrypted-media';
  frame.title = 'Slopesque';
  card.append(frame);
  const grips = [-1, 1].map(dir => {
    const grip = document.createElement('div');
    grip.className = dir < 0 ? 'grip' : 'grip grip-r';
    grip.dataset.dir = String(dir);
    grip.title = 'Redimensionner';
    return grip;
  });
  shadow.append(style, card, ...grips);
  return { el, card, frame, grips };
}

/** The grips resize the panel's box by dragging; the size is kept on release.
 *  @param {HTMLElement[]} grips @param {HTMLElement} card
 *  @param {{ get: () => import('./panel-box.js').Box, set: (box: import('./panel-box.js').Box) => void,
 *    viewW: () => number }} box */
function resizable(grips, card, box) {
  for (const grip of grips) {
    grip.addEventListener('pointerdown', e => {
      e.preventDefault();
      grip.setPointerCapture(e.pointerId);
      card.classList.add('busy'); // the frame would swallow the pointer
      const dir = Number(grip.dataset.dir),
        x0 = e.clientX,
        y0 = e.clientY,
        start = box.get();
      /** @param {PointerEvent} ev */
      const move = ev => box.set(dragBox(start, dir, ev.clientX - x0, ev.clientY - y0, box.viewW()));
      grip.addEventListener('pointermove', move);
      grip.addEventListener(
        'pointerup',
        () => {
          grip.removeEventListener('pointermove', move);
          card.classList.remove('busy');
          const { w, h } = box.get();
          chrome.storage.local.set({ panelSize: { w, h } });
        },
        { once: true },
      );
    });
  }
}
