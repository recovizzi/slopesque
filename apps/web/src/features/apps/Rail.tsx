// The header's bubbles (openspec add-personal-apps, « Bulles du salon et des applications »): Salon (the room's
// activity's icon, its tooltip, a red dot when the room needs me while I'm in an app), a separator, Applis (the
// launcher), then the open apps — most recently shown at the left, icon only (the name is in the tooltip), a ✕ always there, its
// red dot, a small speaker while one of its sounds plays (openspec add-sound-player) — in a row of their own that scrolls sideways (the wheel, a mouse drag, a thin scrollbar) while Salon and
// Applis stay put. A bubble's dot hidden by the scrolling shows on Applis. Moves: motion.ts. Look: rail.css.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { cls, cssVars, Icon, Pressable, ScrollArea, type IconName } from '../../design';
import { MOVE_MS, useFlip, useSideScroll } from './motion';
import { appColor, findApp } from './catalog';
import { useApps } from './store';
import { reducedMotion } from '../../lib/motion';
import { useSound } from '../sound/store';

interface BubbleProps {
  label: string;
  tip: string;
  icon: IconName;
  kind: 'room' | 'apps' | 'app';
  color?: string;
  on: boolean;
  dot?: boolean;
  onClick: () => void;
  onClose?: () => void;
  closeLabel?: string;
  expanded?: boolean;
  /** One of its sounds plays: a small speaker on its disc. */
  sound?: boolean;
}

function Bubble({
  label,
  tip,
  icon,
  kind,
  color,
  on,
  dot,
  onClick,
  onClose,
  closeLabel,
  expanded,
  sound,
}: BubbleProps) {
  return (
    <>
      <Pressable
        className="app-bubble-btn"
        aria-label={label}
        aria-current={on && kind !== 'apps' ? 'true' : undefined}
        aria-expanded={expanded}
        data-tip={tip}
        onClick={onClick}
      >
        <span className="app-ico" style={color ? cssVars({ c: color }) : undefined}>
          <Icon name={icon} />
          {sound && (
            <span className="app-sound" aria-hidden="true">
              <Icon name="volume" />
            </span>
          )}
        </span>
      </Pressable>
      {dot && <span className="app-dot" aria-hidden="true" />}
      {onClose && (
        <Pressable className="app-x" aria-label={closeLabel} data-tip={closeLabel} onClick={onClose}>
          <Icon name="close" />
        </Pressable>
      )}
    </>
  );
}

/** The open apps' row, with the bubbles closing kept a moment at their place. */
function OpenApps({ onHiddenDot }: { onHiddenDot: (hidden: boolean) => void }) {
  const open = useApps(s => s.open),
    active = useApps(s => s.active),
    launcher = useApps(s => s.launcher),
    dots = useApps(s => s.dots),
    { launch, askClose } = useApps.getState();
  // the apps with a sound that plays (a string: a stable value for the store's selector)
  const sounding = useSound(s =>
    s.sources
      .filter(x => x.state === 'playing' && x.owner.kind === 'app')
      .map(x => x.owner.id)
      .join(' '),
  ).split(' ');
  const box = useRef<HTMLDivElement>(null);
  const ids = open.map(o => o.id),
    key = ids.join(' ');
  // the bubbles closing: kept at their place while they slide down (adjusted while rendering, not in an effect)
  const [row, setRow] = useState({ key, ids, leaving: [] as { id: string; at: number }[] });
  if (row.key !== key) {
    const gone = row.ids.filter(id => !ids.includes(id)).map(id => ({ id, at: row.ids.indexOf(id) }));
    setRow({ key, ids, leaving: [...row.leaving.filter(l => !ids.includes(l.id)), ...gone] });
  }
  const leaving = row.leaving.length > 0;
  useEffect(() => {
    if (!leaving) return;
    const t = setTimeout(() => setRow(r => ({ ...r, leaving: [] })), reducedMotion() ? 0 : MOVE_MS);
    return () => clearTimeout(t);
  }, [leaving, key]);
  const shown: { id: string; gone: boolean }[] = ids.map(id => ({ id, gone: false }));
  for (const l of row.leaving) shown.splice(Math.min(l.at, shown.length), 0, { id: l.id, gone: true });

  const order = shown.map(x => `${x.id}${x.gone ? '-' : ''}`).join(' ');
  useFlip(box, order);
  useSideScroll(box);
  // the app shown is at the left: the row scrolled back to it
  const first = ids[0] ?? '';
  useLayoutEffect(() => {
    box.current?.scrollTo?.({ left: 0 });
  }, [first]);

  // a dot hidden by the scrolling: on Applis instead (an observer: told when a bubble enters or leaves the row's view)
  const dotted = ids.filter(id => dots[id]).join(' ');
  useEffect(() => {
    const el = box.current;
    if (!el || !dotted || typeof IntersectionObserver === 'undefined') return;
    const seen = new Map<Element, boolean>();
    const io = new IntersectionObserver(
      entries => {
        for (const e of entries) seen.set(e.target, e.intersectionRatio > 0.6);
        onHiddenDot([...seen.values()].some(v => !v));
      },
      { root: el, threshold: [0, 0.6, 1] },
    );
    for (const b of el.querySelectorAll('[data-dot]')) io.observe(b);
    return () => {
      io.disconnect();
      onHiddenDot(false);
    };
  }, [dotted, onHiddenDot]);

  return (
    <ScrollArea orientation="horizontal" className="app-open-scroll" viewClassName="app-open" ref={box}>
      {shown.map(({ id, gone }) => {
        const a = findApp(id);
        if (!a) return null;
        const on = !gone && id === active && !launcher,
          dot = !gone && !!dots[id],
          sound = !gone && sounding.includes(id);
        return (
          <div
            key={id}
            className={cls('app-bubble', on && 'is-on', gone && 'is-leaving')}
            data-flip={id}
            data-dot={dot || undefined}
            inert={gone || undefined}
          >
            <Bubble
              kind="app"
              label={`${a.name}${dot ? ', nouveauté' : ''}${sound ? ', joue du son' : ''}`}
              sound={sound}
              tip={a.name}
              icon={a.icon}
              color={appColor(a)}
              on={on}
              dot={dot}
              onClick={() => launch(id)}
              onClose={() => askClose(id)}
              closeLabel={`Fermer ${a.name}`}
            />
          </div>
        );
      })}
    </ScrollArea>
  );
}

interface RailProps {
  /** The room's activity's icon and the Salon bubble's tooltip (room-info.ts). */
  roomIcon: IconName;
  roomTip: string;
  /** Why the room needs me while I'm in an app (null: nothing, or the room shown): its red dot. */
  roomCall: string | null;
}

export function Rail({ roomIcon, roomTip, roomCall }: RailProps) {
  const active = useApps(s => s.active),
    launcher = useApps(s => s.launcher),
    { toRoom, setLauncher } = useApps.getState();
  const [hiddenDot, setHiddenDot] = useState(false);
  return (
    <nav className="app-rail" aria-label="Salon et applications">
      <div
        className={cls('app-bubble', 'room', !active && !launcher && 'is-on')}
        data-dot={roomCall ? true : undefined}
      >
        <Bubble
          kind="room"
          label={roomCall ? `Salon, ${roomCall}` : 'Salon'}
          tip={roomTip}
          icon={roomIcon}
          on={!active && !launcher}
          dot={!!roomCall}
          onClick={toRoom}
        />
      </div>
      <span className="app-rail-sep" aria-hidden="true" />
      <div className={cls('app-bubble', 'neutral', launcher && 'is-on')}>
        <Bubble
          kind="apps"
          label="Applications"
          tip="Applications"
          icon="apps"
          on={launcher}
          dot={hiddenDot}
          expanded={launcher}
          onClick={() => setLauncher(!launcher)}
        />
      </div>
      <OpenApps onHiddenDot={setHiddenDot} />
    </nav>
  );
}
