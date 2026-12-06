// The drawing editor (openspec add-draw-app, design.md § 4–7): a reusable component configured by its profile; its host
// gives it a document and its blobs, gets each step back (`onChange`) and a handle to render the work (types.ts). Per
// mounting: one store (store/), one Fabric kit (fabric/: the renderer now, an engine per canvas mount), the tools of
// the registry the profile allows. Its root holds the focus: the shortcuts are read there (keys.ts; Ctrl+S is the
// host's: `onSaveShortcut`), the canvas below the overlay. The active tool's session gets the engine's pointer events
// (tools/types.ts).
import { useEffect, useImperativeHandle, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { cls, DropZone, GlassToneProvider } from '../../../design';
import { Strip } from './anim/Strip';
import { useAnimUpkeep } from './anim/upkeep';
import { FrameThumbs } from './anim/thumbs';
import { idle, runCommand } from './commands';
import { createFabric, type FabricKit } from './fabric';
import { editorHandle } from './handle';
import { useImports } from './import/useImports';
import { copyEvent } from './layers/clipboard';
import { commandFor, editorOwnsKey, entersControl, savesWork, spacePans } from './keys';
import { Overlay } from './overlay/Overlay';
import { EditorContext, useEditor, useEditorStore } from './store/context';
import { createEditorStore, type EditorStore } from './store/store';
import { brushTool } from './tools/brush';
import { toolContext } from './tools/context';
import { useInkStrokes } from './tools/ink-pick';
import { firstTool, toolById, toolsFor } from './tools/registry';
import type { PointerTool, ToolDef } from './tools/types';
import type { DrawEditorProps } from './types';
import { useCanvas } from './useCanvas';
import { useWriting } from './writing';
import { levelDoc } from './store/levels';
import { escapeLeaves } from './levels/escape';
import { useOpenComp } from './levels/useOpenComp';
import { useRest } from './levels/useRest';

/** Narrower than this: the compact overlay (options above the colours, the layers in a pill). */
const NARROW = 480;
/** Lower than this: the layers in a pill, the tools closer together. */
const LOW = 460;

/** The active tool's session on the engine's pointer events, made again when the tool or the engine changes. */
function useToolSession(store: EditorStore, tools: readonly ToolDef[]) {
  const engine = useEditor(s => s.engine);
  const tool = useEditor(s => s.tool);
  const session = useRef<PointerTool | null>(null);
  useEffect(() => {
    const def = toolById(tool, tools);
    if (!engine || !def) return;
    engine.mode(def.engine);
    const s = def.pointer?.(toolContext(store, def, engine));
    session.current = s ?? null;
    const off = s && engine.on({ pointer: e => s[e.type](e) });
    return () => {
      s?.cancel?.();
      off?.();
      session.current = null;
    };
  }, [engine, tool, tools, store]);
  return session;
}

type ViewProps = Omit<
  DrawEditorProps,
  'profile' | 'document' | 'blobs' | 'past' | 'handle' | 'kit' | 'layersFolded'
> & {
  kit: FabricKit;
};

function EditorView({
  kit,
  onChange,
  onClose,
  onSaveShortcut,
  title,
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
  const [size, setSize] = useState({ narrow: false, low: false });
  useCanvas(kit, { stage, free, probe }, onChange);
  useWriting(store, root);
  const session = useToolSession(store, tools);
  useInkStrokes(tools.includes(brushTool) ? brushTool : undefined);
  useAnimUpkeep();
  useRest();
  useOpenComp();
  const imports = useImports(m => onMessage?.(m));
  const animated = useEditor(s => levelDoc(s).timeline !== null);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    el.focus({ preventScroll: true });
    const seen = new ResizeObserver(() => setSize({ narrow: el.clientWidth < NARROW, low: el.clientHeight < LOW }));
    seen.observe(el);
    return () => seen.disconnect();
  }, []);

  const keyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const s = store.getState();
    if (onSaveShortcut && !e.defaultPrevented && savesWork(e)) {
      e.preventDefault(); // never the browser's « save the page »
      if (!e.repeat) onSaveShortcut();
      return;
    }
    if (!editorOwnsKey(e, s.engine?.editing() ?? false)) return;
    if (spacePans(e)) {
      e.preventDefault();
      if (!e.repeat) s.engine?.space(true);
      return;
    }
    if (session.current?.key?.(e)) return void e.preventDefault();
    const c = !entersControl(e) && commandFor(e, tools);
    if (!c || idle(c, store)) return;
    // Escape stays free (an open popover or menu of the overlay closes too), unless it leaves a composition
    if (c.kind === 'deselect' && escapeLeaves(store, root.current)) return void e.preventDefault();
    if (c.kind === 'deselect') session.current?.cancel?.();
    else e.preventDefault();
    runCommand(c, store);
  };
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
        onPaste={imports.onPaste}
        onCopy={e => {
          // Ctrl+C on the chosen layers (layers/clipboard.ts); in a field, a window, a menu, a text being written or a
          // text chosen on the page: theirs
          const text = !(e.currentTarget.ownerDocument.getSelection()?.isCollapsed ?? true);
          if (!text && editorOwnsKey(e, store.getState().engine?.editing() ?? false)) copyEvent(store, e);
        }}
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
          <Overlay
            tools={tools}
            title={title}
            send={send}
            saves={!!onSaveShortcut}
            onClose={onClose}
            narrow={size.narrow}
            low={size.low}
            glass={glass ?? 'dark'}
            onGlassChange={onGlassChange}
            onLayersFolded={onLayersFoldedChange}
          />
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
  ...rest
}: DrawEditorProps) {
  const [kit] = useState(() => given ?? createFabric());
  const [store] = useState(() =>
    createEditorStore({
      profile,
      document,
      past,
      blobs,
      tool: firstTool(toolsFor(profile)),
      renderer: kit.renderer,
      layersFolded,
      thumbs: s => new FrameThumbs(kit.renderer, () => ({ doc: levelDoc(s.getState()), blobs: s.getState().blobs })),
    }),
  );
  useImperativeHandle(handle, () => editorHandle(store, kit.renderer), [store, kit]);
  useEffect(
    () => () => {
      store.getState().thumbs?.close();
      kit.renderer.dispose(); // the animation's bitmaps and composed cells closed with it
    },
    [kit, store],
  );
  return (
    <EditorContext value={store}>
      <EditorView kit={kit} {...rest} />
    </EditorContext>
  );
}
