// A trump set opened (openspec: add-decks-app, « Un jeu d'atouts »): its name (changed in place, 32 characters), how
// many of its 22 cards have a picture, « Importer des images… » (several: each one to the trump its name says,
// atout-7.png → 7, « excuse » → the Excuse, else to the cards without one, in order; files dropped on the table do the
// same; each one framed in the centre), « Dupliquer », « Supprimer ». Its 22 cards on the felt in their order, as the
// game will show them: hovered, a card grows and tilts; dragged onto another, their pictures swap; clicked, its
// framing (FrameSheet). Its weight on the server below.
import { useRef, useState, type DragEvent } from 'react';
import { DECK_NAME_MAX, type DeckView } from '@slopesque/shared';
import { useStore } from '../../app/store';
import { Button, FileInput, Icon, IconButton, TextInput, cls } from '../../design';
import { TrumpCard } from '../cards/tarot/TarotCard';
import { DeckTable } from './DeckTable';
import { FrameSheet } from './FrameSheet';
import { fromFile, sendCard } from './image';
import { CENTRED, cardName, drawn, ko, ORDER, placeFiles } from './model';
import { change } from './store';

interface Props {
  design: DeckView;
  narrow: boolean;
  full: boolean;
  onBack: () => void;
  onDelete: () => void;
}

export function SetEditor({ design, narrow, full, onBack, onDelete }: Props) {
  const [name, setName] = useState(design.name),
    [frame, setFrame] = useState<number | null>(null),
    [over, setOver] = useState(false),
    [busy, setBusy] = useState('');
  const file = useRef<HTMLInputElement>(null);
  if (frame !== null)
    return (
      <FrameSheet key={frame} set={design} n={frame} narrow={narrow} onMove={setFrame} onClose={() => setFrame(null)} />
    );

  const rename = () => {
    const v = name.trim();
    if (v && v !== design.name) void change('decks:rename', { id: design.id, name: v });
    else setName(design.name);
  };
  /** Files imported or dropped: each one to its card, framed in the centre. */
  const put = async (files: File[]) => {
    const to = placeFiles(
      files.map(f => f.name),
      Object.keys(design.cards).map(Number),
    );
    for (const [i, f] of files.entries()) {
      setBusy(`Image ${i + 1} sur ${files.length}…`);
      const src = await fromFile(f);
      const up = typeof src === 'string' ? { ok: false as const, error: src } : await sendCard('trump', src, CENTRED);
      if (!up.ok) {
        useStore.getState().fail(`${f.name} : ${up.error}`);
        continue;
      }
      if (!(await change('decks:card', { id: design.id, card: to[i]!, mediaId: up.value.id }))) break;
    }
    setBusy('');
  };
  const drop = (e: DragEvent) => {
    e.preventDefault();
    setOver(false);
    const files = [...e.dataTransfer.files].filter(f => f.type.startsWith('image/'));
    if (files.length) void put(files);
  };
  const n = drawn(design),
    w = narrow ? 50 : 62,
    h = Math.round((w * 84) / 60);
  const bytes = Object.values(design.cards).reduce((a, c) => a + c.bytes, 0);
  return (
    <>
      <div className="dk-head">
        <IconButton icon="chevronLeft" label="Mes jeux d’atouts" onClick={onBack} />
        <TextInput
          className="dk-title-input"
          value={name}
          maxLength={DECK_NAME_MAX}
          aria-label="Nom du jeu"
          onChange={e => setName(e.target.value)}
          onBlur={rename}
          onKeyDown={e => e.key === 'Enter' && e.currentTarget.blur()}
        />
        <span
          className={cls('dk-count', n === 22 && 'is-done')}
          tabIndex={0}
          data-tip={`${n} atouts sur 22 ont une image ; les autres gardent le Classique`}
        >
          {n}/22
        </span>
        <Button size="sm" variant="ghost" icon="image" disabled={!!busy} onClick={() => file.current?.click()}>
          {narrow ? 'Importer' : 'Importer des images…'}
        </Button>
        <FileInput ref={file} accept="image/*" multiple onFiles={f => void put(f)} />
        <IconButton
          icon="copy"
          label={full ? 'Dupliquer : dix créations au plus' : 'Dupliquer ce jeu'}
          disabled={full}
          onClick={() => void change('decks:duplicate', { id: design.id })}
        />
        <IconButton icon="trash" label="Supprimer ce jeu" onClick={onDelete} />
      </div>
      <div
        className="dk-drop-area"
        onDragOver={e => {
          if (!e.dataTransfer.types.includes('Files')) return;
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={e => e.currentTarget === e.target && setOver(false)}
        onDrop={drop}
      >
        <DeckTable
          slots
          className="dk-set-felt"
          w={w}
          h={h}
          items={ORDER.map(c => ({
            id: String(c),
            label: `${cardName(c)}${design.cards[String(c)] ? '' : ' (Classique)'}`,
            node: <TrumpCard n={c} art={design.cards[String(c)]} />,
          }))}
          onOpen={id => setFrame(Number(id))}
          onSwap={(a, b) => void change('decks:swap', { id: design.id, a: Number(a), b: Number(b) })}
        >
          {over && (
            <div className="dk-drop">
              <Icon name="image" />
              <b>Dépose tes images</b>
              <span>
                D’après le numéro de leur nom (atout-7.png, excuse.jpg), sinon sur les atouts sans image, dans l’ordre.
                Une image déjà là est remplacée.
              </span>
            </div>
          )}
        </DeckTable>
      </div>
      <div className="dk-foot">
        <small>
          {busy ||
            'Clic : cadrer l’image · glisse une carte sur une autre : leurs images s’échangent · dépose des images sur la table.'}
        </small>
        <small className="dk-weight" tabIndex={0} data-tip="Ce que pèse ce jeu sur le serveur (toutes ses versions)">
          {ko(bytes)}
        </small>
      </div>
    </>
  );
}
