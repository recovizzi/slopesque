// The drawing editor (openspec add-draw-app, design.md § 4–7): a reusable component configured by its profile; its host
// gives it a document and its blobs, gets each step back (`onChange`) and a handle to render the work (types.ts). Per
// mounting: one store (store/), one Fabric kit (fabric/: the renderer now, an engine per canvas mount), the tools of
// the registry the profile allows. Its root holds the focus: the shortcuts are read there (keys.ts; Ctrl+S is the
// host's: `onSaveShortcut`), the canvas below the overlay. The active tool's session gets the engine's pointer events
// (tools/types.ts). What a host adds (host.ts: marks, fonts, a « ⋯ » section, the rich text, its history, its pickers)
// is kept in the store as it gives it; the chosen layers are told to it (`onSelection`), and its words (say.ts).
import {
  useEffect,
  useEffectEvent,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from 'react';
import { cls, DropZone, GlassToneProvider } from '../../../design';
import { Strip } from './anim/Strip';
import { useAnimUpkeep } from './anim/upkeep';
import { FrameThumbs } from './anim/thumbs';
import { createFabric } from './fabric';
import type { EngineKit } from './engine/types';
import { editorHandle } from './handle';
import { NO_HOST, type EditorHost, type HostFont } from './host';
import { drawFonts } from './fonts/load';
import { useImports } from './import/useImports';
import { handleEditorKey } from './keyboard';
import { Overlay } from './overlay/Overlay';
import { EditorContext, useEditor, useEditorStore } from './store/context';
import { createEditorStore } from './store/store';
import { type EditorStore } from './store/state';
import { toolContext } from './tools/context';
import { firstTool, toolById, toolsFor } from './tools/registry';
import type { PointerTool, ToolDef } from './tools/types';
import type { DrawEditorProps, EditorMessage } from './types';
import { useCanvas } from './useCanvas';
import { useWriting } from './writing';
import { levelDoc } from './store/levels';
import { useOpenComp } from './levels/useOpenComp';
import { useRest } from './levels/useRest';
import { useRichPictures } from './rich/pictures';
import { closeRich } from './rich/session';
import { toolRoom } from './overlay/tool-room';
import { SayContext } from './say';

/** Narrower than this: the compact overlay (options above the colours, the layers in a pill). */
const NARROW = 480;
/** Lower than this: the layers in a pill, the tools closer together. */
const LOW = 460;

/** The active tool's session on the engine's pointer events, made again when the tool or the engine changes. */
function useToolSession(store: EditorStore, tools: readonly ToolDef[]) {
  const engine = useEditor(s => s.engine);
  const tool = useEditor(s => s.tool);
  const writing = useEditor(s => s.writingRich !== null);
  const session = useRef<PointerTool | null>(null);
  useEffect(() => {
    const def = toolById(tool, tools);
    if (!engine || !def) return;
    if (writing) {
      // a rich text written: the canvas chooses nothing, a click beside the box ends the writing
      engine.mode({ kind: 'pointer', cursor: 'default' });
      return engine.on({ pointer: e => void (e.type === 'down' && closeRich(store)) });
    }
    engine.mode(def.engine);
    const s = def.pointer?.(toolContext(store, def, engine));
    session.current = s ?? null;
    const off = s && engine.on({ pointer: e => s[e.type](e) });
    return () => {
      s?.cancel?.();
      off?.();
      session.current = null;
    };
  }, [engine, tool, tools, store, writing]);
  // what a tool keeps in line while the profile has it, whichever tool is active (`ToolDef.attach`)
  useEffect(() => {
    if (!engine) return;
    const off = tools.map(def => def.attach?.(store, engine));
    return () => off.forEach(f => f?.());
  }, [engine, tools, store]);
  return session;
}

type ViewProps = Omit<
  DrawEditorProps,
  | 'profile'
  | 'document'
  | 'blobs'
  | 'past'
  | 'handle'
  | 'kit'
  | 'layersFolded'
  | 'marks'
  | 'layerMenu'
  | 'fonts'
  | 'rich'
  | 'history'
  | 'insert'
> & {
  kit: EngineKit;
};
const NO_FONTS: readonly HostFont[] = [];

/** The host's parts as the store keeps them (a new object only when one of them changes). */
function useHost(p: Pick<DrawEditorProps, 'marks' | 'layerMenu' | 'fonts' | 'rich' | 'history' | 'insert'>) {
  const { marks = null, layerMenu = null, fonts = NO_FONTS, rich = null, history = null, insert = null } = p;
  return useMemo<EditorHost>(
    () =>
      marks || layerMenu || fonts.length || rich || history || insert
        ? { marks, layerMenu, fonts, rich, history, insert }
        : NO_HOST,
    [marks, layerMenu, fonts, rich, history, insert],
  );
}

/** The host's parts followed by the store; the host's fonts asked for again when their list changes; each change of
 *  the chosen layers told to the host. */
function useHostParts(store: EditorStore, host: EditorHost, onSelection: DrawEditorProps['onSelection']) {
  useEffect(() => {
    if (store.getState().host !== host) store.getState().set({ host });
  }, [store, host]);
  useEffect(() => {
    if (host.fonts.length) void drawFonts.refresh(host.fonts.map(f => `book:${f.family}` as const));
  }, [host.fonts]);
  const told = useEffectEvent((ids: readonly string[]) => onSelection?.(ids));
  useEffect(
    () =>
      store.subscribe((next, prev) => {
        if (next.selection !== prev.selection) told(next.selection);
      }),
    [store],
  );
}

function EditorView({
  kit,
  onChange,
  onClose,
  onSaveShortcut,
  title,
  titleMenu,
  send,
  onMessage,
  glass,
  onGlassChange,
  onLayersFoldedChange,
}: ViewProps) {
  const store = useEditorStore();
  const profile = useEditor(s => s.profile);
  const [tools] = useState(() => toolsFor(profile));
  const root = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const free = useRef<HTMLDivElement>(null);
  const probe = useRef<HTMLSpanElement>(null);
  const [size, setSize] = useState({ narrow: false, low: false, room: null as number | null });
  useCanvas(kit, { stage, free, probe }, onChange);
  useWriting(store, root);
  const session = useToolSession(store, tools);
  useAnimUpkeep();
  useRest();
  useOpenComp();
  useRichPictures();
  const say = (m: EditorMessage) => onMessage?.(m);
  const imports = useImports(root, say);
  const animated = useEditor(s => levelDoc(s).timeline !== null);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    el.focus({ preventScroll: true });
    const seen = new ResizeObserver(() =>
      setSize({ narrow: el.clientWidth < NARROW, low: el.clientHeight < LOW, room: toolRoom(el) }),
    );
    seen.observe(el);
    // the bottom row grows with the tool's options: the tool column's room measured again
    const bottom = el.querySelector('.draw-bottom');
    if (bottom) seen.observe(bottom);
    return () => seen.disconnect();
  }, []);

  const keyDown = (e: KeyboardEvent<HTMLDivElement>) =>
    handleEditorKey(e, store, { root: root.current, tools, session: session.current, onSaveShortcut });
  // a button that disables itself when pressed (« Rétablir » on the last step) drops the focus on the page: the editor
  // takes it back, so Ctrl+S, Ctrl+Z… keep working (a click in a window above, whose own controls keep it, is left)
  const keepFocus = (e: PointerEvent<HTMLDivElement>) => {
    const el = e.currentTarget;
    if (!(e.target instanceof Node) || !el.contains(e.target)) return;
    requestAnimationFrame(() => {
      if (el.isConnected && el.ownerDocument.activeElement === el.ownerDocument.body) el.focus({ preventScroll: true });
    });
  };
  const keyUp = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === ' ') store.getState().engine?.space(false);
    if (e.key.startsWith('Arrow')) store.getState().endGesture();
  };

  return (
    <GlassToneProvider tone={glass ?? 'dark'}>
      <div
        ref={root}
        className={cls('draw-editor', size.narrow && 'is-narrow', size.low && 'is-low', animated && 'has-strip')}
        tabIndex={0}
        aria-label="Dessin"
        data-glass={glass ?? 'dark'}
        onKeyDown={keyDown}
        onKeyUp={keyUp}
        onPointerUp={keepFocus}
        onBlur={e => {
          if (!e.currentTarget.contains(e.relatedTarget)) store.getState().engine?.space(false);
        }}
      >
        <DropZone
          className="draw-drop"
          label="Dépose ton image"
          icon="image"
          enabled={imports.drop}
          onFiles={imports.onFiles}
        >
          <div
            ref={stage}
            className="draw-stage"
            onPointerDown={() => {
              // a text being written keeps the focus in its textarea
              if (!store.getState().engine?.editing()) root.current?.focus({ preventScroll: true });
            }}
          />
          <div ref={free} className="draw-free" aria-hidden="true" />
          <span ref={probe} className="draw-probe" aria-hidden="true" />
          <SayContext value={say}>
            <Overlay
              tools={tools}
              title={title}
              titleMenu={titleMenu}
              send={send}
              saves={!!onSaveShortcut}
              onClose={onClose}
              narrow={size.narrow}
              low={size.low}
              toolRoom={size.room}
              glass={glass ?? 'dark'}
              onGlassChange={onGlassChange}
              onLayersFolded={onLayersFoldedChange}
            />
          </SayContext>
        </DropZone>
        {animated && <Strip folded={size.low} narrow={size.narrow} />}
      </div>
    </GlassToneProvider>
  );
}

export function DrawEditor({
  profile,
  document,
  blobs,
  past,
  handle,
  kit: given,
  layersFolded,
  marks,
  layerMenu,
  fonts,
  rich,
  history,
  insert,
  onSelection,
  ...rest
}: DrawEditorProps) {
  const [kit] = useState(() => given ?? createFabric());
  const host = useHost({ marks, layerMenu, fonts, rich, history, insert });
  const [store] = useState(() =>
    createEditorStore({
      profile,
      document,
      past,
      blobs,
      tool: firstTool(toolsFor(profile)),
      renderer: kit.renderer,
      layersFolded,
      host,
      thumbs: s => new FrameThumbs(kit.renderer, () => ({ doc: levelDoc(s.getState()), blobs: s.getState().blobs })),
    }),
  );
  useImperativeHandle(handle, () => editorHandle(store, kit.renderer), [store, kit]);
  useHostParts(store, host, onSelection);
  const [own] = useState(() => !given);
  useEffect(
    () => () => {
      store.getState().thumbs?.close();
      if (own) kit.renderer.dispose(); // the animation's bitmaps and composed cells closed with it
    },
    [kit, store, own],
  );
  return (
    <EditorContext value={store}>
      <EditorView kit={kit} {...rest} />
    </EditorContext>
  );
}
