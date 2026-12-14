// « Versions ▾ » of the studio's bar (openspec add-book-app, « Enregistrement et versions »; spec F-123): its menu —
// « Enregistrer une version… » (Ctrl+S, the studio's key), the five latest versions (each opened in reading, or the
// window of all of them until the 3D preview comes), « Toutes les versions… » — and the two windows it opens, which the
// studio holds (`window`, so that its Ctrl+S opens the same one). The latest are read each time the menu opens.
import { useState } from 'react';
import { Button, Icon, IconButton, MenuButton, MenuItem, MenuSection, useNow } from '../../../../design';
import type { VersionInfo, VersionsApi } from './api';
import { RECENT_VERSIONS, versionName, versionWhen } from './model';
import { SaveVersionDialog } from './SaveVersionDialog';
import { VersionsDialog } from './VersionsDialog';

export type VersionsWindow = 'save' | 'all' | null;

export interface VersionsMenuProps {
  api: VersionsApi;
  /** The book's title (the window's). */
  title: string;
  /** The window open, held by the studio. */
  window: VersionsWindow;
  onWindow: (w: VersionsWindow) => void;
  /** A version restored (the book reopened by the studio). */
  onRestored: () => void;
  /** Why versions can't be kept now (a book open elsewhere: read only); null: they can. */
  blocked?: string | null;
  /** Its icon alone (a narrow bar). */
  compact?: boolean;
}

export function VersionsMenu({ api, title, window, onWindow, onRestored, blocked, compact }: VersionsMenuProps) {
  const [recent, setRecent] = useState<VersionInfo[]>([]);
  const now = useNow(60_000);
  const load = () =>
    void api.list().then(
      v => setRecent(v.slice(0, RECENT_VERSIONS)),
      () => setRecent([]),
    );
  const pick = (v: VersionInfo) => (api.read ? api.read(v.id) : onWindow('all'));
  return (
    <>
      <MenuButton
        label="Versions"
        className="mph-versions-menu"
        trigger={(open, toggle) => {
          const click = () => {
            if (!open) load();
            toggle();
          };
          const common = { 'aria-haspopup': 'menu' as const, 'aria-expanded': open, onClick: click };
          return compact ? (
            <IconButton icon="history" label="Versions" tip blocked={blocked} {...common} />
          ) : (
            <Button variant="ghost" size="sm" icon="history" blocked={blocked} {...common}>
              Versions <Icon name="chevronDown" size={14} />
            </Button>
          );
        }}
      >
        {close => (
          <>
            <MenuItem icon="plus" keys="Ctrl+S" onClick={() => (close(), onWindow('save'))}>
              Enregistrer une version…
            </MenuItem>
            {recent.length > 0 && (
              <MenuSection title="Dernières versions">
                {recent.map(v => (
                  <MenuItem key={v.id} icon="clock" onClick={() => (close(), pick(v))}>
                    <span className="mph-version-item">
                      <b className="mph-version-name">{versionName(v)}</b>
                      <span className="mph-version-when">· {versionWhen(Date.parse(v.at), now)}</span>
                    </span>
                  </MenuItem>
                ))}
              </MenuSection>
            )}
            <MenuItem icon="history" onClick={() => (close(), onWindow('all'))}>
              Toutes les versions…
            </MenuItem>
          </>
        )}
      </MenuButton>
      {window === 'save' && (
        <SaveVersionDialog api={api} onSaved={() => onWindow(null)} onCancel={() => onWindow(null)} />
      )}
      {window === 'all' && (
        <VersionsDialog
          api={api}
          title={title}
          onRestored={() => (onWindow(null), onRestored())}
          onClose={() => onWindow(null)}
        />
      )}
    </>
  );
}
