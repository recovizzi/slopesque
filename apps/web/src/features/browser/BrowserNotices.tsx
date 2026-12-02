// The Navigateur's floating cards (openspec: add-browser-app, « Suivi de navigation », « Affichage forcé des sites qui
// refusent le cadre »): over the site, in a corner of the frame's area (one above the other when both are there), so
// the frame keeps its whole height. Each says what is missing and asks for it: the navigation tracking (the address
// isn't followed, sharing is blocked; « Autoriser le suivi », absent when it can't be given here), the access to every
// site (sites refusing the frame shown anyway; « Autoriser tous les sites »). « Fermer » only hides a card (Escape
// too). `focus`: the card was asked for (Partager pressed): the focus goes to its action; else it takes none.
import { useEffect, useRef, type KeyboardEvent } from 'react';
import { Button, Note, Panel, Stack } from '../../design';

const TRACKING = {
  none: 'Le suivi de navigation n’est pas possible ici : l’adresse n’est pas suivie, le partage est bloqué.',
  off: 'Suivi de navigation non autorisé : l’adresse affichée ne suit pas tes clics dans le site, le partage est bloqué, et un site qui refuse l’affichage ici ou ne répond pas montre la page d’erreur du navigateur.',
};
export const SITES_TEXT =
  'Certains sites refusent de s’afficher ici. Autorise l’accès à tous les sites pour les afficher quand même : ton navigateur dira « Lire et modifier toutes vos données sur tous les sites ». Il ne sert qu’à ce cadre, tant que le Navigateur est ouvert ; tu n’y es pas connecté à tes comptes.';

interface NoticeProps {
  label: string;
  text: string;
  /** The action's name (null: none here). */
  action: string | null;
  focus: boolean;
  onAction: () => void;
  onClose: () => void;
}

function Notice({ label, text, action, focus, onAction, onClose }: NoticeProps) {
  const act = useRef<HTMLButtonElement>(null),
    close = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (focus) (act.current ?? close.current)?.focus();
  }, [focus]);
  const key = (e: KeyboardEvent) => {
    if (e.key !== 'Escape') return;
    e.stopPropagation();
    onClose();
  };
  return (
    <Panel elevated pad="sm" role="group" aria-label={label} className="browser-notice" onKeyDown={key}>
      <Note as="div">{text}</Note>
      <Stack dir="row" wrap justify="end" gap={3}>
        <Button ref={close} variant="ghost" size="sm" onClick={onClose}>
          Fermer
        </Button>
        {action && (
          <Button ref={act} size="sm" onClick={onAction}>
            {action}
          </Button>
        )}
      </Stack>
    </Panel>
  );
}

export interface TrackingCardProps {
  /** `off`: the permission can be asked; `none`: it can't. */
  track: 'off' | 'none';
  focus: boolean;
  onAllow: () => void;
  onClose: () => void;
}

export function TrackingCard({ track, focus, onAllow, onClose }: TrackingCardProps) {
  return (
    <Notice
      label="Suivi de navigation"
      text={TRACKING[track]}
      action={track === 'off' ? 'Autoriser le suivi' : null}
      focus={focus}
      onAction={onAllow}
      onClose={onClose}
    />
  );
}

/** The card of the access to every site (the frame's bypass, bypass.ts): shown on its own, never focused. */
export function SitesCard({ onAllow, onClose }: { onAllow: () => void; onClose: () => void }) {
  return (
    <Notice
      label="Sites qui refusent l’affichage"
      text={SITES_TEXT}
      action="Autoriser tous les sites"
      focus={false}
      onAction={onAllow}
      onClose={onClose}
    />
  );
}
