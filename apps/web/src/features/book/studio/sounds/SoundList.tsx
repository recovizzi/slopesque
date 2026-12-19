// The book's sounds (openspec add-book-app, book-app « Poser les sons sur les pages », « Sons d'un livre »; spec F-171,
// F-175): one row each — its colour (the handle: chosen to put it on a page, or carried onto the frieze), its name and
// kind, its length, weight and quality, ▶ / ⏸ to listen, « ⋯ » to rename it, compress it again at another quality,
// set its volume, replace its file or delete it (SoundDialogs.tsx) —, then « Importer un son » and the total, with a
// warning past 15 Mo.
import { cuesUsing, soundsBytes, SOUNDS_HEAVY_BYTES, type Sound } from '@slopesque/book';
import { useRef, useState } from 'react';
import {
  Badge,
  Button,
  FileInput,
  IconButton,
  List,
  ListRow,
  MenuButton,
  MenuItem,
  Note,
  Pressable,
  cssVars,
} from '../../../../design';
import type { Live } from '../../session/live';
import { useStudio } from '../../session/state';
import type { SoundDrag } from './drag';
import { askImport, isSoundFile, SOUND_ACCEPT } from './import';
import { KIND_WORDS, soundColour, soundFacts, soundsTotal } from './model';
import { pageTurnSound } from '../../parts/PageTurn';
import { SoundDialog, type SoundDialogKind } from './SoundDialogs';
import type { Listen } from '../../parts/useListen';

export interface SoundListProps {
  live: Live;
  drag: SoundDrag;
  listen: Listen;
  /** The sound chosen to put on a page. */
  armed: string | null;
  onArmed(mark: string | null): void;
  say(message: string): void;
}

export function SoundList({ live, drag, listen, armed, onArmed, say }: SoundListProps) {
  const plan = useStudio(s => s.book.sound);
  const turning = pageTurnSound(plan);
  const writable = useStudio(s => s.writable);
  const [dialog, setDialog] = useState<{ kind: SoundDialogKind; sound: Sound } | null>(null);
  const field = useRef<HTMLInputElement>(null);
  const replacing = useRef<string | null>(null);
  const pick = (replace: string | null) => {
    replacing.current = replace;
    field.current?.click();
  };
  const take = (files: File[]) => {
    const file = files.find(isSoundFile) ?? files[0];
    const replace = replacing.current;
    replacing.current = null;
    if (!file) return;
    askImport(live, replace ? { kind: 'replace', file, soundId: replace } : { kind: 'new', file });
  };
  return (
    <>
      {plan.sounds.length === 0 && (
        <Note>Aucun son pour l’instant : importe une ambiance ou un bruitage (MP3, WAV, OGG, FLAC, M4A).</Note>
      )}
      {plan.sounds.length > 0 && (
        <List className="mph-sounds">
          {plan.sounds.map(s => {
            const state = listen.state(s.id);
            const colour = soundColour(plan, s.id);
            return (
              <ListRow
                key={s.id}
                selected={armed === s.id}
                media={
                  <Pressable
                    bare
                    className="mph-sound-handle"
                    style={cssVars({ 'mph-fz-colour': colour })}
                    aria-label={`Choisir ${s.name} pour le poser sur une page`}
                    aria-pressed={armed === s.id}
                    disabled={!writable}
                    onClick={() => onArmed(armed === s.id ? null : s.id)}
                    {...drag.handle({ kind: 'new', mark: s.id })}
                  >
                    <span className="mph-sound-dot" />
                  </Pressable>
                }
                title={
                  <span className="mph-sound-name">
                    {s.name}{' '}
                    <Badge tone={s.kind === 'ambiance' ? 'soft' : 'neutral'} size="xs">
                      {KIND_WORDS[s.kind]}
                    </Badge>
                    {turning?.id === s.id && (
                      <>
                        {' '}
                        <Badge tone="accent" size="xs">
                          Bruit de page
                        </Badge>
                      </>
                    )}
                  </span>
                }
                help={soundFacts(s)}
                aside={
                  <span className="mph-sound-actions">
                    <IconButton
                      icon={state === 'playing' ? 'pause' : 'playSm'}
                      size="sm"
                      label={state === 'playing' ? `Mettre en pause ${s.name}` : `Écouter ${s.name}`}
                      onClick={() => listen.toggle(s)}
                    />
                    {writable && (
                      <MenuButton
                        label={`Actions : ${s.name}`}
                        trigger={(open, toggle) => (
                          <IconButton
                            icon="more"
                            size="sm"
                            label={`Actions : ${s.name}`}
                            pressed={open}
                            onClick={toggle}
                          />
                        )}
                      >
                        {close => {
                          const act = (f: () => void) => () => {
                            close();
                            f();
                          };
                          return (
                            <>
                              <MenuItem icon="pencil" onClick={act(() => setDialog({ kind: 'rename', sound: s }))}>
                                Renommer…
                              </MenuItem>
                              <MenuItem
                                icon="soundWave"
                                onClick={act(() => askImport(live, { kind: 'quality', soundId: s.id }))}
                              >
                                Qualité…
                              </MenuItem>
                              <MenuItem icon="volume" onClick={act(() => setDialog({ kind: 'volume', sound: s }))}>
                                Volume relatif…
                              </MenuItem>
                              <MenuItem icon="upload" onClick={act(() => pick(s.id))}>
                                Remplacer…
                              </MenuItem>
                              <MenuItem
                                icon="trash"
                                danger
                                onClick={act(() => setDialog({ kind: 'delete', sound: s }))}
                              >
                                Supprimer…
                              </MenuItem>
                            </>
                          );
                        }}
                      </MenuButton>
                    )}
                  </span>
                }
              />
            );
          })}
        </List>
      )}
      <div className="mph-sounds-foot">
        {writable && (
          <Button variant="ghost" size="sm" icon="upload" onClick={() => pick(null)}>
            Importer un son
          </Button>
        )}
        <span className="mph-sounds-total">{soundsTotal(plan)}</span>
        <FileInput ref={field} accept={SOUND_ACCEPT} onFiles={take} />
      </div>
      {soundsBytes(plan) > SOUNDS_HEAVY_BYTES && (
        <Note tone="pending">Plus de 15 Mo de sons : le livre sera long à télécharger et à ouvrir.</Note>
      )}
      {dialog && (
        <SoundDialog
          live={live}
          kind={dialog.kind}
          sound={dialog.sound}
          pages={cuesUsing(plan, dialog.sound.id).length}
          turnsPages={turning?.id === dialog.sound.id}
          onClose={() => setDialog(null)}
          say={say}
        />
      )}
    </>
  );
}
