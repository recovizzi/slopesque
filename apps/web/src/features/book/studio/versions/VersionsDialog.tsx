// The versions of a book (openspec add-book-app, « Enregistrement et versions »; spec F-121…F-124): « + Enregistrer une
// version maintenant » (named by its date), then one row per version, the newest first — its cover as it was, its name,
// when, where it comes from —, each with « Ouvrir en lecture » (the 3D preview, greyed until it comes), « Restaurer »
// (confirmed: the state now is kept as a version first) and « Supprimer » (confirmed). A failure is said in a Toast.
import { useEffect, useState } from 'react';
import { useStore } from '../../../../app/store';
import {
  Button,
  ConfirmDialog,
  EmptyState,
  IconButton,
  List,
  ListRow,
  LoadingState,
  Modal,
  Note,
  useNow,
} from '../../../../design';
import { asStorageError } from '../../storage';
import type { VersionInfo, VersionsApi } from './api';
import { defaultVersionName, READ_LATER, versionLine, versionName } from './model';
import { VersionCover } from './VersionCover';

export const VERSIONS_NOTE =
  'Restaurer garde d’abord l’état actuel en version. Une version est faite à chaque publication et à chaque export.';

export interface VersionsDialogProps {
  api: VersionsApi;
  /** The book's title. */
  title: string;
  /** A version restored: the book is the version's now (the window closes). */
  onRestored: () => void;
  onClose: () => void;
}

type Asked = { kind: 'restore' | 'remove'; v: VersionInfo } | null;

const fail = (e: unknown) => useStore.getState().fail(asStorageError(e).message);

export function VersionsDialog({ api, title, onRestored, onClose }: VersionsDialogProps) {
  const [versions, setVersions] = useState<VersionInfo[] | null>(null);
  const [read, setRead] = useState(0);
  const [busy, setBusy] = useState<'save' | 'restore' | 'remove' | null>(null);
  const [asked, setAsked] = useState<Asked>(null);
  const now = useNow(60_000);
  useEffect(() => {
    let live = true;
    api.list().then(
      v => live && setVersions(v),
      e => {
        if (!live) return;
        setVersions([]);
        fail(e);
      },
    );
    return () => {
      live = false;
    };
  }, [api, read]);
  const reload = () => setRead(n => n + 1);

  /** One action at a time; the list read again after it. */
  const act = (kind: 'save' | 'restore' | 'remove', work: () => Promise<unknown>, after = reload) => {
    if (busy) return;
    setBusy(kind);
    work()
      .then(after, fail)
      .finally(() => {
        setBusy(null);
        setAsked(null);
      });
  };

  return (
    <Modal title={`Versions de « ${title} »`} size="md" closeButton className="mph-versions" onClose={onClose}>
      <Button
        variant="ghost"
        size="sm"
        icon="plus"
        busy={busy === 'save'}
        busyText="Enregistrement…"
        onClick={() => act('save', () => api.save(defaultVersionName(Date.now())))}
      >
        Enregistrer une version maintenant
      </Button>
      {versions === null ? (
        <LoadingState>Lecture des versions…</LoadingState>
      ) : versions.length === 0 ? (
        <EmptyState icon="history">Pas encore de version de ce livre.</EmptyState>
      ) : (
        <List className="mph-versions-list">
          {versions.map(v => {
            const name = versionName(v);
            return (
              <ListRow
                key={v.id}
                media={<VersionCover api={api} id={v.id} />}
                title={name}
                help={versionLine(v, now)}
                aside={
                  <span className="mph-version-actions">
                    <IconButton
                      icon="eye"
                      size="sm"
                      label={`Ouvrir en lecture : ${name}`}
                      tip
                      title={api.read ? 'Ouvrir en lecture' : READ_LATER}
                      blocked={api.read ? null : READ_LATER}
                      onClick={() => api.read?.(v.id)}
                    />
                    <IconButton
                      icon="reset"
                      size="sm"
                      label={`Restaurer : ${name}`}
                      tip
                      title="Restaurer…"
                      onClick={() => setAsked({ kind: 'restore', v })}
                    />
                    <IconButton
                      icon="trash"
                      size="sm"
                      label={`Supprimer : ${name}`}
                      tip
                      title="Supprimer…"
                      onClick={() => setAsked({ kind: 'remove', v })}
                    />
                  </span>
                }
              />
            );
          })}
        </List>
      )}
      <Note>{VERSIONS_NOTE}</Note>
      {asked?.kind === 'restore' && (
        <ConfirmDialog
          title="Restaurer cette version ?"
          confirm="Restaurer"
          tone="primary"
          busy={busy === 'restore'}
          subject={<b>{versionName(asked.v)}</b>}
          onConfirm={() => act('restore', () => api.restore(asked.v.id), onRestored)}
          onCancel={() => setAsked(null)}
        >
          Restaurer garde d’abord l’état actuel en version.
        </ConfirmDialog>
      )}
      {asked?.kind === 'remove' && (
        <ConfirmDialog
          title="Supprimer cette version ?"
          confirm="Supprimer"
          busy={busy === 'remove'}
          subject={<b>{versionName(asked.v)}</b>}
          onConfirm={() => act('remove', () => api.remove(asked.v.id))}
          onCancel={() => setAsked(null)}
        >
          Le livre ne change pas ; seule cette version est oubliée.
        </ConfirmDialog>
      )}
    </Modal>
  );
}
