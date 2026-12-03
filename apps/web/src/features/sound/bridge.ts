// The sites' sound in the panel (openspec add-sound-player, « Son des sites du Navigateur »; design.md decision 3): a
// frame's bridge (apps/extension/src/media-bridge.js) opens a runtime.connect port; every panel open hears it, this one
// keeps the ports of its own tab only (the others ignored, never disconnected: that would close the channel for the
// panel of their tab too, without telling it), validates each message (zod: mediaFrameMessage) and makes each frame
// that played a source (registerSource), its commands sent back on the port; the master gain is pushed to every frame
// (at once, and at each change once the settings are read). A frame belongs to an app by its name
// (`<iframe name="slp:web">`, its hello); a nested frame by the frame tree (webNavigation, when given) up to a named
// frame, else by the origin of the frame above it (the one just below the panel). A frame linked to nothing (the chat's
// YouTube player) is ignored. A source leaves the list as soon as its frame has nothing left to play or resume
// (`media: null`) or its document is gone (the port closed: another page, the frame removed); the header's player then
// follows its own 20 s (store.ts).
import {
  FRAME_NAME_PREFIX,
  MEDIA_PORT,
  masterGain,
  mediaFrameMessage,
  type MediaCommand,
  type MediaFrameMessage,
} from '@slopesque/shared';
import { ownerLook, ownerOfName } from './owner';
import { useSound, type SourceOwner } from './store';

/** What the bridge uses of a port (chrome.runtime.Port is one). */
export interface BridgePort {
  name: string;
  sender?: { tab?: { id?: number }; frameId?: number; documentId?: string };
  postMessage(message: unknown): void;
  onMessage: { addListener(f: (message: unknown) => void): void };
  onDisconnect: { addListener(f: () => void): void };
}
interface Frame {
  port: BridgePort;
  id: string;
  frameId: number;
  link: MediaFrameMessage['link'] | null;
  owner: Promise<SourceOwner | null> | null;
  queue: Promise<boolean>;
  registered: boolean;
  gone: boolean;
}
export interface BridgeEnv {
  /** The panel's tab (null: none, a popup window). */
  tab: Promise<number | null>;
  /** A frame's parent in the tab (null: unknown — the tracking not given). */
  parentOf(tab: number, frameId: number): Promise<number | null>;
}

const PLAY: MediaCommand = { type: 'command', command: 'play' },
  PAUSE: MediaCommand = { type: 'command', command: 'pause' };

export function createBridge(env: BridgeEnv) {
  const frames = new Set<Frame>();
  /** The port a source's commands go to: its document's newest (a bridge whose port closed opens another one). */
  const live = new Map<string, Frame>();
  let n = 0;
  const post = (f: Frame, m: MediaCommand) => {
    try {
      f.port.postMessage(m);
    } catch {
      /* the frame is going */
    }
  };
  const gain = (): MediaCommand => ({ type: 'gain', gain: masterGain(useSound.getState().settings) });
  const named = (frameId: number) =>
    [...frames].find(f => f.frameId === frameId && f.link?.depth === 0 && f.link.name)?.link?.name ?? null;

  /** The frame's source leaves the list. */
  function letGo(f: Frame) {
    f.registered = false;
    useSound.getState().unregister(f.id);
  }
  /** A command to the source `id`'s document, on its newest port. */
  const command = (id: string, m: MediaCommand) => {
    const f = live.get(id);
    if (f) post(f, m);
  };

  async function ownerOf(f: Frame, link: MediaFrameMessage['link']): Promise<SourceOwner | null> {
    if (link.depth === 0) return ownerOfName(link.name, FRAME_NAME_PREFIX);
    const tab = await env.tab;
    let id: number | null = f.frameId;
    for (let k = 0; tab !== null && id !== null && id > 0 && k <= link.depth; k++) {
      id = await env.parentOf(tab, id).catch(() => null);
      const name = id === null ? null : named(id);
      if (name) return ownerOfName(name, FRAME_NAME_PREFIX);
    }
    // no frame tree: the direct frame of the same origin (one owner only)
    const owners = new Set(
      [...frames].filter(d => d.link?.depth === 0 && d.link.origin === link.origin).map(d => d.link?.name ?? ''),
    );
    return owners.size === 1 ? ownerOfName([...owners][0] ?? null, FRAME_NAME_PREFIX) : null;
  }

  async function take(f: Frame, raw: unknown) {
    const parsed = mediaFrameMessage.safeParse(raw);
    if (!parsed.success || f.gone) return;
    const m = parsed.data;
    f.link = m.link;
    f.owner ??= ownerOf(f, m.link);
    const owner = await f.owner;
    if (!owner || f.gone) return;
    if (!m.media) {
      if (f.registered) letGo(f); // nothing left to play or resume there: the source goes at once
      return;
    }
    const fields = {
      title: m.title || m.site,
      detail: `${ownerLook(owner).name} · ${m.site}`,
      state: m.media.state,
      audible: m.media.audible,
    };
    const sound = useSound.getState();
    if (f.registered) return sound.updateSource(f.id, fields);
    f.registered = true;
    const id = f.id;
    sound.registerSource({ id, owner, ...fields, play: () => command(id, PLAY), pause: () => command(id, PAUSE) });
  }

  function connect(port: BridgePort) {
    if (port.name !== MEDIA_PORT) return;
    const frameId = port.sender?.frameId ?? -1;
    const f: Frame = {
      port,
      id: `frame:${port.sender?.documentId ?? `${frameId}-${++n}`}`,
      frameId,
      link: null,
      owner: null,
      registered: false,
      gone: false,
      // its messages wait for its tab to be checked: another tab's frame is ignored — never port.disconnect(), which
      // closes the channel for every panel at once without telling the one of its tab (its source then never leaves)
      queue: env.tab.then(tab => {
        if (f.gone) return false; // gone before its tab was known
        if (tab === null || port.sender?.tab?.id !== tab) {
          f.gone = true;
          return false;
        }
        // the same document on a new port (its bridge's previous one closed): this one takes its place and its source
        const before = live.get(f.id);
        if (before) {
          before.gone = true;
          frames.delete(before);
          f.registered = before.registered;
        }
        live.set(f.id, f);
        frames.add(f);
        if (useSound.getState().loaded) post(f, gain());
        return true;
      }),
    };
    port.onMessage.addListener(raw => {
      f.queue = f.queue.then(async ok => (ok && (await take(f, raw)), ok)).catch(() => false);
    });
    // its document gone (another page, the frame removed, the panel's app closed): its source leaves at once
    port.onDisconnect.addListener(() => {
      f.gone = true;
      frames.delete(f);
      if (live.get(f.id) !== f) return; // replaced by a newer port of its document
      live.delete(f.id);
      if (f.registered) letGo(f);
    });
  }

  return {
    connect,
    /** The master gain to every frame (the settings read, or changed). */
    pushGain: () => {
      if (!useSound.getState().loaded) return;
      const g = gain();
      for (const f of frames) post(f, g);
    },
    stop: () => {
      for (const f of frames) if (f.registered) useSound.getState().unregister(f.id);
      frames.clear();
      live.clear();
    },
  };
}

/** In the extension: the panel hears its tab's frames until the function returned is called. */
export function startSoundBridge(): () => void {
  if (typeof chrome === 'undefined' || !chrome.runtime?.onConnect) return () => undefined;
  const tab = chrome.tabs?.getCurrent
    ? chrome.tabs.getCurrent().then(
        t => t?.id ?? null,
        () => null,
      )
    : Promise.resolve(null);
  const bridge = createBridge({
    tab,
    parentOf: async (tabId, frameId) => {
      const nav = chrome.webNavigation; // only with the Navigateur's tracking
      if (!nav?.getFrame) return null;
      return (await nav.getFrame({ tabId, frameId }))?.parentFrameId ?? null;
    },
  });
  const connect = (port: chrome.runtime.Port) => bridge.connect(port);
  chrome.runtime.onConnect.addListener(connect);
  const off = useSound.subscribe((s, p) => {
    if (s.settings !== p.settings || s.loaded !== p.loaded) bridge.pushGain();
  });
  return () => {
    chrome.runtime.onConnect.removeListener(connect);
    off();
    bridge.stop();
  };
}
