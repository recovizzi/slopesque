// @ts-check
// The registry of a framed site's media (src/media-registry.js) on plain objects standing for media elements.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { KEPT_OFF_PAGE, frameState, mediaRegistry } from '../src/media-registry.js';

/** A media element as the registry reads it; `played` is the volume really played (the native accessor's). */
class FakeMedia {
  paused = true;
  ended = false;
  muted = false;
  isConnected = false;
  autoplay = false;
  src = '';
  played = 1;
  /** @type {Map<string, (this: FakeMedia, e: Event) => void>} */
  on = new Map();
  /** @param {Partial<FakeMedia>} props */
  constructor(props = {}) {
    Object.assign(this, props);
  }
  /** @param {string} type */
  fire(type) {
    this.on.get(type)?.call(this, /** @type {Event} */ ({ type }));
  }
}

/** A registry on fake natives: the clock ticks once per read, play() can be made to fail. */
function setup({ failPlay = false } = {}) {
  let now = 0,
    changes = 0,
    listened = 0;
  /** @type {FakeMedia[]} */
  const playedBy = [];
  /** @type {ReturnType<typeof mediaRegistry<FakeMedia>>} */
  const registry = mediaRegistry({
    changed: () => void changes++,
    clock: () => ++now,
    listen: (el, type, fn) => {
      listened++;
      el.on.set(type, fn);
    },
    getVolume: el => el.played,
    setVolume: (el, v) => void (el.played = v),
    play: async el => {
      playedBy.push(el);
      if (failPlay) throw new Error('NotAllowedError');
      el.paused = false;
    },
    pause: el => void (el.paused = true),
  });
  /** The site starts a media (its play()). @param {FakeMedia} el */
  const sitePlay = el => {
    registry.sitePlay(el);
    el.paused = false;
  };
  return { registry, sitePlay, playedBy, changes: () => changes, listened: () => listened };
}

describe('media registry', () => {
  it('knows nothing before a media plays', () => {
    const { registry } = setup();
    assert.deepEqual(registry.state(), { any: false, playing: false, paused: false, audible: false });
  });

  it('counts a media that plays, audible unless muted or at zero', () => {
    const { registry, sitePlay } = setup();
    const a = new FakeMedia({ isConnected: true });
    sitePlay(a);
    assert.deepEqual(registry.state(), { any: true, playing: true, paused: false, audible: true });
    a.muted = true;
    assert.equal(registry.state().audible, false);
    a.muted = false;
    registry.writeVolume(a, 0);
    assert.equal(registry.state().audible, false);
    a.paused = true;
    assert.deepEqual(registry.state(), { any: true, playing: false, paused: true, audible: false });
  });

  it('listens to a media once, from its first play or `autoplay`', () => {
    const { registry, sitePlay, listened } = setup();
    const a = new FakeMedia();
    registry.adopt(a);
    const once = listened();
    assert.equal(once, 7); // play, playing, pause, ended, volumechange, emptied, error
    registry.adopt(a);
    sitePlay(a);
    registry.start(a);
    assert.equal(listened(), once);
    // adopted only (`autoplay` set): not counted until it plays; its own `play` then counts it
    const b = new FakeMedia();
    registry.adopt(b);
    assert.equal(registry.state().playing, true); // a alone
    a.paused = true;
    b.paused = false;
    b.fire('play');
    assert.deepEqual(registry.state(), { any: true, playing: true, paused: true, audible: true });
  });

  it('keeps a virtual volume: the site reads its own, the sound plays at page × master', () => {
    const { registry, sitePlay } = setup();
    const a = new FakeMedia({ played: 0.8 });
    assert.equal(registry.readVolume(a), undefined); // not known: the browser's own value
    assert.equal(registry.writeVolume(a, 0.5), false);
    sitePlay(a);
    assert.equal(registry.readVolume(a), 0.8); // found on the element at its first play
    registry.setGain(0.5);
    assert.equal(a.played, 0.4);
    assert.equal(registry.writeVolume(a, 0.6), true);
    assert.equal(registry.readVolume(a), 0.6);
    assert.equal(a.played, 0.3);
    assert.equal(registry.writeVolume(a, 2), false); // out of range: the browser's own error
    assert.equal(registry.writeVolume(a, Number.NaN), false);
    assert.equal(registry.readVolume(a), 0.6);
  });

  it('pauses what plays and resumes it, else the media started last', async () => {
    const { registry, sitePlay, playedBy } = setup();
    const [a, b, c] = [new FakeMedia(), new FakeMedia(), new FakeMedia()];
    sitePlay(a);
    sitePlay(b);
    sitePlay(c);
    c.paused = true; // paused by the site: not the player's to resume
    registry.pause();
    assert.deepEqual([a.paused, b.paused], [true, true]);
    registry.resume();
    await Promise.resolve();
    assert.deepEqual(playedBy, [a, b]);
    assert.equal(c.paused, true);
    // nothing held: the one started last (b was resumed after a)
    a.paused = b.paused = true;
    registry.resume();
    await Promise.resolve();
    assert.deepEqual(playedBy, [a, b, b]);
  });

  it('lets a media the site plays again out of what the pause holds', async () => {
    const { registry, sitePlay, playedBy } = setup();
    const [a, b] = [new FakeMedia(), new FakeMedia()];
    sitePlay(a);
    sitePlay(b);
    registry.pause();
    sitePlay(a);
    a.paused = true; // and the site pauses it again itself
    registry.resume();
    await Promise.resolve();
    assert.deepEqual(playedBy, [b]);
  });

  it('says a failed resume as a change', async () => {
    const { registry, sitePlay, changes } = setup({ failPlay: true });
    const a = new FakeMedia();
    sitePlay(a);
    a.paused = true;
    const before = changes();
    registry.resume();
    await new Promise(resolve => setTimeout(resolve, 0));
    assert.equal(changes(), before + 1);
  });

  it('forgets a media the page dropped, or one out of the page that ended', () => {
    const { registry, sitePlay } = setup();
    const a = new FakeMedia({ isConnected: true });
    sitePlay(a);
    a.paused = true;
    a.isConnected = false; // removed from the page
    assert.equal(registry.state().any, false);
    const b = new FakeMedia();
    sitePlay(b);
    b.ended = true;
    b.paused = true;
    assert.equal(registry.state().any, false);
    // still playing out of the page: kept
    const c = new FakeMedia({ isConnected: true });
    sitePlay(c);
    c.isConnected = false;
    assert.equal(registry.state().playing, true);
  });

  it(`keeps at most ${KEPT_OFF_PAGE} paused media never put in the page, the oldest forgotten first`, async () => {
    const { registry, sitePlay, playedBy } = setup();
    const all = Array.from({ length: KEPT_OFF_PAGE + 2 }, () => new FakeMedia());
    for (const el of all) {
      sitePlay(el);
      el.paused = true;
    }
    assert.equal(registry.state().paused, true);
    // the two oldest are forgotten: the latest is resumed, and pausing what plays holds only the kept ones
    for (const el of all) el.paused = false;
    registry.pause();
    for (const el of all.slice(0, 2)) assert.equal(el.paused, false, 'forgotten: not paused by the player');
    for (const el of all.slice(2)) assert.equal(el.paused, true);
    registry.resume();
    await Promise.resolve();
    assert.deepEqual(playedBy, all.slice(2));
  });

  it('stops counting an emptied or failed media until it plays again', async () => {
    const { registry, sitePlay, playedBy, changes } = setup();
    const a = new FakeMedia({ isConnected: true });
    sitePlay(a);
    a.paused = true;
    const before = changes();
    a.fire('emptied');
    assert.equal(changes(), before + 1);
    assert.equal(registry.state().any, false);
    registry.resume();
    await Promise.resolve();
    assert.deepEqual(playedBy, []); // nothing to resume
    sitePlay(a);
    assert.equal(registry.state().playing, true);
    // an error counts even while it plays
    a.fire('error');
    assert.equal(registry.state().any, false);
  });

  it('keeps counting a media emptied before a new source starts by itself, or while it plays', () => {
    const { registry, sitePlay } = setup();
    const a = new FakeMedia({ isConnected: true, autoplay: true, src: 'next.mp3' });
    sitePlay(a);
    a.paused = true;
    a.fire('emptied');
    assert.equal(registry.state().any, true);
    const b = new FakeMedia({ isConnected: true });
    sitePlay(b);
    b.fire('emptied');
    assert.equal(registry.state().playing, true);
  });
});

describe('frame state', () => {
  const none = { any: false, playing: false, paused: false, audible: false };
  it('is null when nothing is there to play or resume', () => {
    assert.equal(frameState([none, none]), null);
    assert.equal(frameState([]), null);
  });
  it('plays when one part plays, else is paused when one is, else ended', () => {
    const playing = { any: true, playing: true, paused: false, audible: false };
    const paused = { any: true, playing: false, paused: true, audible: false };
    const ended = { any: true, playing: false, paused: false, audible: false };
    assert.deepEqual(frameState([paused, playing]), { state: 'playing', audible: false });
    assert.deepEqual(frameState([ended, paused]), { state: 'paused', audible: false });
    assert.deepEqual(frameState([ended, none]), { state: 'ended', audible: false });
  });
  it('is audible when one part is', () => {
    const heard = { any: true, playing: true, paused: false, audible: true };
    assert.deepEqual(frameState([none, heard]), { state: 'playing', audible: true });
    // the key order is the one sent to the bridge as JSON
    assert.equal(JSON.stringify(frameState([heard, none])), '{"state":"playing","audible":true}');
  });
});
