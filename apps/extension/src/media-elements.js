// @ts-check
// The media elements of a site framed by the panel, for media-hook.js (openspec add-sound-player, design.md decisions
// 1 and 4), in the PAGE's world: the prototypes hooked onto the registry (media-registry.js: what may play or be
// resumed, the frame's state, the pause and resume, the virtual volume). A media is seen when it plays:
// HTMLMediaElement.prototype.play (even a `new Audio()` never put in the page, or one in a closed shadow root); `play`
// in capture on the document (an `autoplay` media of the page); and its own `play` once the site gives it `autoplay`
// (the property, setAttribute, toggleAttribute — replaced on HTMLMediaElement.prototype only: no other element pays for
// it) — a `new Audio()` never put in the page, `autoplay` then `src`, no play() (Deezer's player): its events never
// reach the document. The volume the site sets and reads is the registry's virtual one. The natives are kept at start.
import { mediaRegistry } from './media-registry.js';

/** @param {unknown} name */
const isAutoplay = name => typeof name === 'string' && name.toLowerCase() === 'autoplay';

/** Hooks the media elements; `changed` is called when the frame's state may have changed. Null when this browser has no
 *  volume accessor to hook (nothing replaced then).
 *  @param {() => void} changed */
export function hookElements(changed) {
  const media = HTMLMediaElement.prototype;
  const nativePlay = media.play,
    nativePause = media.pause,
    nativeSetAttribute = Element.prototype.setAttribute,
    nativeToggleAttribute = Element.prototype.toggleAttribute;
  const volume = Object.getOwnPropertyDescriptor(media, 'volume'),
    autoplay = Object.getOwnPropertyDescriptor(media, 'autoplay');
  const getVolume = volume?.get,
    setVolume = volume?.set;
  const listen = EventTarget.prototype.addEventListener,
    clock = performance.now.bind(performance);
  if (!getVolume || !setVolume) return null;

  /** @type {ReturnType<typeof mediaRegistry<HTMLMediaElement>>} */
  const registry = mediaRegistry({
    changed,
    clock,
    listen: (el, type, fn) => listen.call(el, type, fn),
    getVolume: el => getVolume.call(el),
    setVolume: (el, v) => setVolume.call(el, v),
    play: el => Reflect.apply(nativePlay, el, []),
    pause: el => nativePause.call(el),
  });
  const { adopt, start } = registry;

  Object.defineProperty(media, 'volume', {
    configurable: true,
    enumerable: volume?.enumerable ?? true,
    /** @this {HTMLMediaElement} */
    get() {
      return registry.readVolume(this) ?? getVolume.call(this);
    },
    /** @this {HTMLMediaElement} @param {number} v */
    set(v) {
      if (!registry.writeVolume(this, Number(v))) setVolume.call(this, v); // the browser's own error
    },
  });
  /** @param {string} name @param {(this: HTMLMediaElement, ...args: unknown[]) => unknown} value */
  const method = (name, value) => Object.defineProperty(media, name, { configurable: true, writable: true, value });
  method('play', function play(...args) {
    registry.sitePlay(this);
    return Reflect.apply(nativePlay, this, args);
  });
  // a media that may start by itself: its own `play` listened to from now (it may never be in the document)
  method('setAttribute', function setAttribute(...args) {
    if (isAutoplay(args[0])) adopt(this);
    return Reflect.apply(nativeSetAttribute, this, args);
  });
  method('toggleAttribute', function toggleAttribute(...args) {
    if (isAutoplay(args[0])) adopt(this);
    return Reflect.apply(nativeToggleAttribute, this, args);
  });
  const getAutoplay = autoplay?.get,
    setAutoplay = autoplay?.set;
  if (getAutoplay && setAutoplay)
    Object.defineProperty(media, 'autoplay', {
      configurable: true,
      enumerable: autoplay?.enumerable ?? true,
      /** @this {HTMLMediaElement} */
      get() {
        return getAutoplay.call(this);
      },
      /** @this {HTMLMediaElement} @param {boolean} v */
      set(v) {
        if (v) adopt(this);
        setAutoplay.call(this, v);
      },
    });
  // a media of the page started by `autoplay` (no play() call): its `play` event, in capture (it doesn't bubble)
  listen.call(
    document,
    'play',
    e => {
      if (!(e.target instanceof HTMLMediaElement)) return;
      start(e.target);
      changed();
    },
    true,
  );

  const { state, pause, resume, setGain } = registry;
  return { state, pause, resume, setGain };
}
