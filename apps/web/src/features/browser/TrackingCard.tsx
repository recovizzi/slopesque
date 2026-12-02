// The floating card of a navigation tracking missing (openspec: add-browser-app, « Suivi de navigation »): over the
// site, in a corner of the frame's area, so the frame keeps its whole height. It says the address isn't followed and
// sharing is blocked; « Autoriser le suivi » asks the permission again (absent when it can't be given here), « Fermer »
// only hides the card (Escape too). `focus`: the card was asked for (Partager pressed): the focus goes to its action.
import { useEffect, useRef, type KeyboardEvent } from 'react';
import { Button, Note, Panel, Stack } from '../../design';

const TEXT = {
  none: 'Le suivi de navigation n’est pas possible ici : l’adresse n’est pas suivie, le partage est bloqué.',
  off: 'Suivi de navigation non autorisé : l’adresse affichée ne suit pas tes clics dans le site, le partage est bloqué, et un site qui refuse l’affichage ici montre la page d’erreur du navigateur.',
};

export interface TrackingCardProps {
  /** `off`: the permission can be asked; `none`: it can't. */
  track: 'off' | 'none';
  focus: boolean;
  onAllow: () => void;
  onClose: () => void;
}

export function TrackingCard({ track, focus, onAllow, onClose }: TrackingCardProps) {
  const allow = useRef<HTMLButtonElement>(null),
    close = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (focus) (allow.current ?? close.current)?.focus();
  }, [focus]);
  const key = (e: KeyboardEvent) => {
    if (e.key !== 'Escape') return;
    e.stopPropagation();
    onClose();
  };
  return (
    <Panel
      elevated
      pad="sm"
      role="group"
      aria-label="Suivi de navigation"
      className="browser-untracked"
      onKeyDown={key}
    >
      <Note as="div">{TEXT[track]}</Note>
      <Stack dir="row" wrap justify="end" gap={3}>
        <Button ref={close} variant="ghost" size="sm" onClick={onClose}>
          Fermer
        </Button>
        {track === 'off' && (
          <Button ref={allow} size="sm" onClick={onAllow}>
            Autoriser le suivi
          </Button>
        )}
      </Stack>
    </Panel>
  );
}
