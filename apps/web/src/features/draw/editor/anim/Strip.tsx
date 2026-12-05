// The frame strip (spec draw-app « Animation : la frise »; the mockup's `gif` scenes, animation.md § 2.2): the editor's
// lowest band, full width, only in an animated document — the overlay's bottom bars and the layers sit above it.
// Lecture / pause (Entrée), the counter « 13 / 24 », the thumbnails (anim/StripFrames.tsx), the onion skin, the
// selection and the length (« 8 → 20 », « 80 ms · 1,9 s »), the scope « Image | Sélection | Toutes » (ScopeControl.tsx;
// narrow or folded: in the « ⋯ » and a badge), the « ⋯ » of the scope's actions (anim/StripMenu.tsx), the chip
// « Aussi sur » above (AlsoChip.tsx) — its
// « Durée… » window out of the strip's glass (a window inside it would be held in the band: the glass's backdrop
// filter contains what is fixed). In a low panel it folds to the play button and a slim slider; narrow, without the
// selection's words.
import { useState } from 'react';
import { framesOf, totalMs } from '@slopesque/draw';
import { Glass, IconButton, Range, cls } from '../../../../design';
import { useDoc, useEditor, useEditorStore } from '../store/context';
import { pickFrame, togglePlay } from './actions';
import { AlsoChip } from './AlsoChip';
import { DelayWindow } from './DelayWindow';
import { usePlayback, useOnion } from './playback';
import { ScopeBadge, ScopeControl } from './ScopeControl';
import { rangeText, selectedFrames } from './selection';
import { StripFrames } from './StripFrames';
import { StripMenu } from './StripMenu';

const seconds = (ms: number) => (ms / 1000).toLocaleString('fr-FR', { maximumFractionDigits: 1 });

function Info() {
  const doc = useDoc();
  const frame = useEditor(s => s.frame);
  const frameKeys = useEditor(s => s.frameKeys);
  const ids = selectedFrames(doc, { frame, frameKeys });
  const ms = framesOf(doc).find(f => f.id === frame)?.ms ?? 0;
  return (
    <span className="draw-strip-info">
      <b>{ids.length > 1 ? rangeText(doc, ids) : `Image ${rangeText(doc, ids)}`}</b>
      <span>
        {ms} ms · {seconds(totalMs(doc))} s
      </span>
    </span>
  );
}

/** The folded strip's slider: the playhead (a frame chosen as by a click). */
function Scrubber() {
  const store = useEditorStore();
  const doc = useDoc();
  const frame = useEditor(s => s.frame);
  const frames = framesOf(doc);
  const at = Math.max(
    0,
    frames.findIndex(f => f.id === frame),
  );
  return (
    <Range
      className="draw-scrub"
      min={0}
      max={frames.length - 1}
      value={at}
      aria-label="Image"
      aria-valuetext={`Image ${at + 1} sur ${frames.length}`}
      onChange={i => {
        const f = frames[i];
        if (f) pickFrame(store, f.id);
      }}
    />
  );
}

export function Strip({ folded, narrow }: { folded: boolean; narrow: boolean }) {
  const store = useEditorStore();
  const doc = useDoc();
  const playing = useEditor(s => s.playing);
  const onion = useEditor(s => s.onion);
  const frame = useEditor(s => s.frame);
  const [delay, setDelay] = useState(false);
  usePlayback();
  useOnion();
  const frames = framesOf(doc);
  const at = frames.findIndex(f => f.id === frame) + 1;
  return (
    <>
      <Glass className={cls('draw-strip', folded && 'is-folded')} role="region" aria-label="Frise des images">
        <IconButton
          icon={playing ? 'pause' : 'play'}
          label={playing ? 'Pause (Entrée)' : 'Lire (Entrée)'}
          tip
          disabled={frames.length < 2}
          onClick={() => togglePlay(store)}
        />
        <span className="draw-strip-count" aria-live={playing ? 'off' : 'polite'}>
          {at} / {frames.length}
        </span>
        {folded ? <Scrubber /> : <StripFrames />}
        <IconButton
          icon="onion"
          label="Pelure d’oignon"
          title="Pelure d’oignon : voir l’image d’avant en transparence"
          tip
          pressed={onion}
          onClick={() => store.getState().set({ onion: !onion })}
        />
        {!folded && !narrow && <Info />}
        {folded || narrow ? <ScopeBadge /> : <ScopeControl />}
        <StripMenu onDelay={() => setDelay(true)} withScope={folded || narrow} />
        <AlsoChip narrow={narrow || folded} />
      </Glass>
      {delay && <DelayWindow onClose={() => setDelay(false)} />}
    </>
  );
}
