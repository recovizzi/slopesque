// The windows of a sound's « ⋯ » (openspec add-book-app, book-app « Poser les sons sur les pages »; spec F-171,
// F-175): « Renommer… », « Volume relatif… » (the slider changes it at once: listen to hear it), « Supprimer… » — its
// confirmation says how many pages carry it (and that the page turn goes back to the rustle when it was its sound),
// and deleting it takes it off them.
import { changeSound, dropSound, NAME_MAX, type Sound } from '@slopesque/book';
import { useState } from 'react';
import { Button, ConfirmDialog, Field, Modal, ModalButtons, Slider, TextInput } from '../../../../design';
import type { Live } from '../../session/live';
import { editPlan } from './model';

export type SoundDialogKind = 'rename' | 'volume' | 'delete';

export interface SoundDialogProps {
  live: Live;
  kind: SoundDialogKind;
  sound: Sound;
  /** The pages that carry it. */
  pages: number;
  /** It is the page turn's sound. */
  turnsPages?: boolean;
  onClose(): void;
  say(message: string): void;
}

/** « Il est posé sur 3 pages : il en sera retiré. » */
export function carriedBy(pages: number): string {
  if (!pages) return 'Il n’est posé sur aucune page.';
  return `Il est posé sur ${pages === 1 ? 'une page' : `${pages} pages`} : il en sera retiré.`;
}

export function SoundDialog({ live, kind, sound, pages, turnsPages, onClose, say }: SoundDialogProps) {
  if (kind === 'delete')
    return (
      <ConfirmDialog
        title={`Supprimer « ${sound.name} » ?`}
        confirm="Supprimer"
        onCancel={onClose}
        onConfirm={() => {
          editPlan(live, p => dropSound(p, sound.id));
          onClose();
          say(`« ${sound.name} » est supprimé.`);
        }}
      >
        {carriedBy(pages)}
        {turnsPages && ' Il sert aussi de bruit de page : le froissement le remplacera.'}
      </ConfirmDialog>
    );
  if (kind === 'volume') return <VolumeDialog live={live} sound={sound} onClose={onClose} />;
  return <RenameDialog live={live} sound={sound} onClose={onClose} />;
}

function RenameDialog({ live, sound, onClose }: { live: Live; sound: Sound; onClose(): void }) {
  const [name, setName] = useState(sound.name);
  return (
    <Modal
      title="Renommer le son"
      size="sm"
      as="form"
      onClose={onClose}
      onSubmit={e => {
        e.preventDefault();
        const n = name.trim().slice(0, NAME_MAX);
        if (n) editPlan(live, p => changeSound(p, sound.id, { name: n }));
        onClose();
      }}
    >
      <Field label="Nom">
        <TextInput value={name} maxLength={NAME_MAX} autoFocus onChange={e => setName(e.target.value)} />
      </Field>
      <ModalButtons>
        <Button type="button" variant="ghost" onClick={onClose}>
          Annuler
        </Button>
        <Button type="submit" disabled={!name.trim()}>
          Renommer
        </Button>
      </ModalButtons>
    </Modal>
  );
}

function VolumeDialog({ live, sound, onClose }: { live: Live; sound: Sound; onClose(): void }) {
  const [volume, setVolume] = useState(Math.round(sound.volume * 100));
  return (
    <Modal title={`Volume de « ${sound.name} »`} size="sm" onClose={onClose}>
      <Slider
        label="Volume relatif"
        value={volume}
        min={0}
        max={100}
        step={5}
        unit=" %"
        onChange={v => {
          setVolume(v);
          editPlan(live, p => changeSound(p, sound.id, { volume: v / 100 }), `volume:${sound.id}`);
        }}
      />
      <ModalButtons>
        <Button type="button" onClick={onClose}>
          Fermer
        </Button>
      </ModalButtons>
    </Modal>
  );
}
