// The properties' Sons tab (openspec add-book-app, book-app « Propriétés de la page, du livre et des sons », « Poser
// les sons sur les pages », « Sons d'un livre »; spec F-174, F-175, F-178): the book's sounds and their import
// (SoundList.tsx), the frieze of the pages with « Silence » to carry or choose and « Tout voir » (Frieze.tsx), how to
// use it in one sentence, the book's own settings — the page turn's noise (parts/PageTurn.tsx, its sound imported
// here), the crossfade between two
// ambiences, the starting volume — and « Écouter depuis cette page », the preview on the spread open. Each change is a
// step of the structure's history: Ctrl+Z / Ctrl+Y in the tab undo and redo it (StructureHistory.tsx), as « Annuler
// (pages) ».
import { moveMark, putMark, SILENCE } from '@slopesque/book';
import { useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Button, FileInput, Note, Slider, cssVars } from '../../../../design';
import type { BookAssets } from '../../session/assets';
import { structureKeys } from '../pages/StructureHistory';
import type { Live } from '../../session/live';
import { useStudio } from '../../session/state';
import { useSoundDrag, type Carried } from './drag';
import { Frieze } from './Frieze';
import { askImport, isSoundFile, SOUND_ACCEPT } from './import';
import { editPlan, soundColour } from './model';
import { PageTurnChoice } from '../../parts/PageTurn';
import { SoundList } from './SoundList';
import { useListen } from '../../parts/useListen';

export interface SoundsTabProps {
  live: Live;
  assets: BookAssets;
  say(message: string): void;
  /** « Écouter depuis cette page »: the preview on that page's spread. */
  onPreview(pageId: string): void;
}

export function SoundsTab({ live, assets, say, onPreview }: SoundsTabProps) {
  const book = useStudio(s => s.book);
  const current = useStudio(s => s.current);
  const writable = useStudio(s => s.writable);
  const [armed, setArmed] = useState<string | null>(null);
  const [all, setAll] = useState(false);
  const scroller = useRef<HTMLElement | null>(null);
  const turnFile = useRef<HTMLInputElement>(null);
  const listen = useListen(assets, book.title, say);
  const put = (pageId: string, mark: string) => {
    editPlan(live, p => putMark(p, pageId, mark));
    setArmed(null);
  };
  const drop = (what: Carried, pageId: string) => {
    if (what.kind === 'new') return put(pageId, what.mark);
    const { from, track } = what;
    editPlan(live, p => moveMark(p, from, pageId, track));
  };
  const drag = useSoundDrag(drop, scroller);
  const plan = book.sound;
  const carried = drag.held?.what;
  const ghost =
    carried?.kind === 'new'
      ? carried.mark === SILENCE
        ? 'Silence'
        : plan.sounds.find(s => s.id === carried.mark)?.name
      : null;
  return (
    <div className="mph-sounds-tab" onKeyDown={structureKeys(live)}>
      <SoundList live={live} drag={drag} listen={listen} armed={armed} onArmed={setArmed} say={say} />
      <div className="mph-fz-head">
        <h3 className="mph-fz-title">Frise des pages</h3>
        {writable && (
          <Button
            variant="ghost"
            size="xs"
            icon="volumeOff"
            className="mph-fz-silence"
            pressed={armed === SILENCE}
            aria-label="Choisir « Silence » pour le poser sur une page"
            onClick={() => setArmed(armed === SILENCE ? null : SILENCE)}
            {...drag.handle({ kind: 'new', mark: SILENCE })}
          >
            Silence
          </Button>
        )}
        <Button variant="ghost" size="xs" icon="spreads" pressed={all} onClick={() => setAll(a => !a)}>
          Tout voir
        </Button>
      </div>
      <Frieze
        live={live}
        drag={drag}
        scroller={scroller}
        all={all}
        armed={armed}
        onArmed={setArmed}
        onPut={put}
        onListen={onPreview}
      />
      <Note>
        Dépose une ambiance, « Silence » ou un bruitage sur une page. Une ambiance court jusqu’à la page avant la
        suivante.
      </Note>
      {writable && (
        <>
          <PageTurnChoice x={live} listen={listen} onImport={() => turnFile.current?.click()} />
          <FileInput
            ref={turnFile}
            accept={SOUND_ACCEPT}
            aria-label="Son du bruit de page"
            onFiles={files => {
              const file = files.find(isSoundFile) ?? files[0];
              if (file) askImport(live, { kind: 'new', file, turn: true });
            }}
          />
          <Slider
            label="Fondu entre deux ambiances"
            value={plan.crossfadeMs / 1000}
            min={0}
            max={5}
            step={0.5}
            unit=" s"
            onChange={v => editPlan(live, p => ({ ...p, crossfadeMs: Math.round(v * 1000) }), 'crossfade')}
          />
          <Slider
            label="Volume au départ"
            value={Math.round(plan.defaultVolume * 100)}
            min={0}
            max={100}
            step={5}
            unit=" %"
            onChange={v => editPlan(live, p => ({ ...p, defaultVolume: v / 100 }), 'start-volume')}
          />
        </>
      )}
      <Button variant="ghost" size="sm" icon="bookOpen" onClick={() => onPreview(current)}>
        Écouter depuis cette page
      </Button>
      {ghost &&
        drag.held &&
        createPortal(
          <span
            className="mph-fz-ghost"
            style={cssVars({
              'mph-ghost-x': `${drag.held.x}px`,
              'mph-ghost-y': `${drag.held.y}px`,
              ...(carried?.kind === 'new' &&
                carried.mark !== SILENCE && { 'mph-fz-colour': soundColour(plan, carried.mark) }),
            })}
            aria-hidden="true"
          >
            {ghost}
          </span>,
          document.body,
        )}
    </div>
  );
}
