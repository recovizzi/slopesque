// The launcher (openspec add-personal-apps, « Lanceur d'applications »): a frosted veil over the stage only (the
// chat's drawer stays usable), the stage blurred under it; the apps in a grid that fits the width and scrolls, their
// icon in a disc of their colour, their name under it; a dot under an open one; « Bientôt » ones greyed and disabled.
// Escape (not while a confirmation is asked: the window closes first), a click on the veil, its ✕ close it; an app
// clicked opens (or shows) and closes it. Look: launcher.css.
import { useEffect, useRef, type MouseEvent } from 'react';
import { Badge, cls, cssVars, Icon, IconButton, Pressable, ScrollArea } from '../../design';
import { APPS, appColor, openable } from './registry';
import { useApps } from './store';

export function Launcher() {
  const open = useApps(s => s.open),
    ask = useApps(s => s.ask),
    { launch, setLauncher } = useApps.getState();
  const box = useRef<HTMLDivElement>(null);
  const asking = !!ask;
  // Escape on the document: before the shell's (on window), which would close the panel
  useEffect(() => {
    if (asking) return;
    const k = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      e.preventDefault();
      useApps.getState().setLauncher(false);
    };
    document.addEventListener('keydown', k);
    return () => document.removeEventListener('keydown', k);
  }, [asking]);
  // the focus on the first app as it opens
  useEffect(() => {
    box.current?.querySelector<HTMLElement>('.app-tile:not(:disabled)')?.focus();
  }, []);
  const closeOnVeil = (e: MouseEvent) => {
    if (e.target === e.currentTarget) setLauncher(false);
  };
  return (
    <div className="launcher" ref={box} role="dialog" aria-label="Applications" onClick={closeOnVeil}>
      <div className="launcher-head">
        <div className="launcher-title">
          <h2>Applications</h2>
          <p>Pour toi : le salon continue sans toi, rien n’est montré aux autres avant l’envoi.</p>
        </div>
        <IconButton icon="close" shape="round" label="Fermer les applications" onClick={() => setLauncher(false)} />
      </div>
      <ScrollArea as="ul" className="launcher-scroll" viewClassName="launcher-grid" onClick={closeOnVeil}>
        {APPS.map(a => {
          const ready = openable(a.id),
            isOpen = open.some(o => o.id === a.id);
          return (
            <li key={a.id}>
              <Pressable
                className={cls('app-tile', !ready && 'is-soon', isOpen && 'is-open')}
                disabled={!ready}
                aria-label={ready ? (isOpen ? `${a.name}, ouverte` : a.name) : `${a.name}, bientôt`}
                onClick={() => launch(a.id)}
              >
                <span className="app-ico" style={ready ? cssVars({ c: appColor(a) }) : undefined}>
                  <Icon name={a.icon} />
                </span>
                <span className="app-tile-name">{a.name}</span>
                {!ready && (
                  <Badge tone="neutral" size="xs">
                    Bientôt
                  </Badge>
                )}
              </Pressable>
            </li>
          );
        })}
      </ScrollArea>
    </div>
  );
}
