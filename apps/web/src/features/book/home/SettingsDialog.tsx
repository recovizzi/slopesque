// Ma Petite Histoire's Paramètres (openspec add-book-app, « Paramètres de l'application »): Auteur — the name copied into
// each new book, not the account's —, Stockage — what the books weigh here, the sentence on the extension's removal,
// the automatic backup (the permission asked as it is turned on; refused: back off, said), each book's last backup,
// « Tout sauvegarder maintenant (.mph) » —,
// Général — the welcome animation. Kept per server and account (settings.ts), never in the app's memory.
import { backupReminderIn } from '@slopesque/book';
import { useEffect, useState } from 'react';
import {
  Button,
  DrawerHeading,
  Field,
  Meter,
  Modal,
  Note,
  Stack,
  Switch,
  Tabs,
  TextInput,
  useNow,
  type TabItem,
} from '../../../design';
import { formatBytes } from '../../../lib/bytes';
import type { BookSettings } from '../settings';
import { MEMORY_ONLY, type ProjectMeta, type StoreKind } from '../storage';
import { editedAgo } from './model';

export type SettingsTab = 'author' | 'storage' | 'general';
const TABS: TabItem<SettingsTab>[] = [
  { id: 'author', label: 'Auteur' },
  { id: 'storage', label: 'Stockage' },
  { id: 'general', label: 'Général' },
];
export const UNINSTALL = 'Désinstaller l’extension efface tes livres : garde des sauvegardes .mph.';

export interface SettingsDialogProps {
  settings: BookSettings;
  onChange: (patch: Partial<Omit<BookSettings, 'schemaVersion'>>) => void;
  /** The automatic backup turned on: the permission asked; null when given, else the sentence. */
  onAskBackup: () => Promise<string | null>;
  /** Every book saved now; resolves once done. */
  onSaveAll: () => Promise<void>;
  books: readonly ProjectMeta[];
  bytes: number;
  kind: StoreKind;
  tab?: SettingsTab;
  onClose: () => void;
}

/** The browser's room for the extension (null when it does not say). */
function useQuota(): number | null {
  const [quota, setQuota] = useState<number | null>(null);
  useEffect(() => {
    let live = true;
    void navigator.storage
      ?.estimate?.()
      .then(e => live && setQuota(e.quota ?? null))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);
  return quota;
}

function backupLine(b: ProjectMeta, now: number): string {
  const due = backupReminderIn(b, now);
  const done = b.backupAt ? `sauvegardé ${editedAgo(b.backupAt, now)}` : 'jamais sauvegardé';
  if (due === null) return done;
  return due === 0 ? `${done} · à sauvegarder` : `${done} · rappel dans ${due} j`;
}

function Storage(p: SettingsDialogProps) {
  const now = useNow(60_000);
  const quota = useQuota();
  const [said, setSaid] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);
  const [saving, setSaving] = useState(false);
  const count = p.books.length;
  return (
    <div className="mph-settings-body">
      <Field label={p.kind === 'memory' ? 'En mémoire seulement' : 'Dans ce navigateur'} as="div">
        {quota ? <Meter value={Math.min(1, p.bytes / quota)} size="sm" label="Espace pris par les livres" /> : null}
      </Field>
      <p className="mph-small">
        {p.bytes ? formatBytes(p.bytes) : '0 Ko'} · {count} {count < 2 ? 'livre' : 'livres'} · pas de limite de nombre
        ni de durée
      </p>
      <Note size="sm" tone={p.kind === 'memory' ? 'danger' : undefined}>
        {p.kind === 'memory' ? MEMORY_ONLY : UNINSTALL}
      </Note>
      <DrawerHeading>Sauvegardes</DrawerHeading>
      <Switch
        checked={p.settings.autoBackup}
        disabled={asking}
        label="Sauvegarde automatique dans Téléchargements/Ma Petite Histoire/"
        onChange={on => {
          setSaid(null);
          if (!on) return p.onChange({ autoBackup: false });
          setAsking(true);
          void p.onAskBackup().then(refused => {
            setAsking(false);
            if (refused) setSaid(refused);
            else p.onChange({ autoBackup: true });
          });
        }}
      />
      {said ? (
        <div role="status">
          <Note tone="pending">{said}</Note>
        </div>
      ) : (
        <p className="mph-small">
          À la fermeture d’un livre modifié et à chaque version nommée. Ces fichiers restent après une désinstallation.
        </p>
      )}
      {count > 0 && (
        <Stack as="ul" gap={2} className="mph-backups" aria-label="Dernières sauvegardes">
          {p.books.map(b => (
            <li key={b.id}>
              <b>{b.title}</b>
              <span>{backupLine(b, now)}</span>
            </li>
          ))}
        </Stack>
      )}
      {count > 0 && (
        <Button
          variant="ghost"
          icon="download"
          disabled={saving}
          onClick={() => {
            setSaving(true);
            void p.onSaveAll().finally(() => setSaving(false));
          }}
        >
          Tout sauvegarder maintenant (.mph)
        </Button>
      )}
    </div>
  );
}

export function SettingsDialog(p: SettingsDialogProps) {
  const [tab, setTab] = useState<SettingsTab>(p.tab ?? 'author');
  const [name, setName] = useState(p.settings.author.name);
  return (
    <Modal title="Paramètres" size="md" closeButton className="mph-settings" onClose={p.onClose}>
      <Tabs tabs={TABS} value={tab} onChange={setTab} />
      {tab === 'author' && (
        <div className="mph-settings-body">
          <Field
            label="Nom d’auteur"
            help="Par défaut « gente personne ». Copié dans chaque nouveau livre ; les livres existants gardent le leur."
          >
            <TextInput
              value={name}
              maxLength={120}
              onChange={e => {
                setName(e.target.value);
                const kept = e.target.value.trim();
                if (kept) p.onChange({ author: { name: kept } });
              }}
            />
          </Field>
          <Note size="sm">Ce nom est celui de tes livres, pas celui de ton compte Slopesque.</Note>
        </div>
      )}
      {tab === 'storage' && <Storage {...p} />}
      {tab === 'general' && (
        <div className="mph-settings-body">
          <Switch checked={p.settings.splash} onChange={splash => p.onChange({ splash })} label="Animation d’accueil" />
          <Note size="sm">
            Une fois par ouverture du panneau ; « Réduire les animations » de Slopesque la remplace par un fondu.
          </Note>
        </div>
      )}
    </Modal>
  );
}
