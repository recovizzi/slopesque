// The evolution's banner (spec « Évolution : le bandeau et les étapes »; design.md § 11): above the board when the
// chosen layer evolves, a glass bar « ◆ Début | Fin ◆ · Douce ▾ · ✕ » — the steps (more than two: « Début », « 2 »,
// « 3 »…, « Fin »; beyond four: « ‹ Étape 2/5 › »), each taking the playhead there and pressed when it is there; the
// passage's options (PassageMenu), a text's mode (TextModeMenu), the note « Formes trop différentes : fondu »,
// « Enchaîner » (a new passage after the « Fin »: motion/chain.ts, greyed at 8 steps or locked), and ✕
// (the evolution gone, the current frame's state kept; Annuler brings it back). Centred over the free area, its
// content's width on one row; compact in a narrow or low panel, or when its words do not fit on one row (oneRow.ts: the
// ease by its curve only, the note in a tip). Hidden while playing, and by a profile without evolutions.
import { useRef } from 'react';
import { Button, Glass, Icon, IconButton, Segmented } from '../../../../design';
import { useLevelDoc, useEditor, useEditorStore } from '../store/context';
import { frameIndexOf } from '../store/levels';
import { askChain, chainReason } from './chain';
import { evolutionOf, STEPS_SHOWN, textWords, type EvolutionModel } from './model';
import { useTooWide } from './oneRow';
import { PassageMenu } from './PassageMenu';
import { goToStep, stopEvolution } from './start';
import { TextModeMenu } from './TextModeMenu';

const DIAMOND = '◆';
const FADED = 'Formes trop différentes : fondu';

/** « ◆ Début », « Fin ◆ », « 2 »: the ends carry their diamond on their outer side. */
function stepText(word: string, k: number, n: number) {
  return k === 0 ? `${DIAMOND} ${word}` : k === n - 1 ? `${word} ${DIAMOND}` : word;
}

function Steps({ evo }: { evo: EvolutionModel }) {
  const store = useEditorStore();
  const n = evo.steps.length;
  const go = (k: number) => goToStep(store, evo.layer.id, k);
  if (n <= STEPS_SHOWN)
    return (
      <Segmented
        tone="glass"
        size="xs"
        label="Étapes"
        value={evo.step >= 0 ? String(evo.step) : ''}
        onChange={v => go(Number(v))}
        options={evo.steps.map(s => ({ value: String(s.k), label: stepText(s.word, s.k, n), title: s.word }))}
      />
    );
  // beyond four steps: the one before, the one shown (or the passage between two), the one after
  const here = evo.step >= 0 ? evo.step : evo.k;
  const before = evo.step >= 0 ? evo.step - 1 : evo.k;
  const after = evo.step >= 0 ? evo.step + 1 : evo.k + 1;
  return (
    <span className="draw-banner-steps" role="group" aria-label="Étapes">
      <IconButton icon="chevronLeft" size="sm" label="Étape d’avant" disabled={before < 0} onClick={() => go(before)} />
      <Button size="xs" tone="glass" variant="ghost" pressed={evo.step >= 0} onClick={() => go(here)}>
        {evo.step >= 0 ? `Étape ${evo.step + 1}/${n}` : `Étapes ${evo.k + 1}–${evo.k + 2}/${n}`}
      </Button>
      <IconButton
        icon="chevronRight"
        size="sm"
        label="Étape d’après"
        disabled={after > n - 1}
        onClick={() => go(after)}
      />
    </span>
  );
}

const CHAIN = 'Enchaîner une évolution depuis la Fin';

/** « Enchaîner »: its word (compact: its icon only), greyed with its reason. */
function ChainButton({ id, compact }: { id: string; compact: boolean }) {
  const store = useEditorStore();
  const reason = useEditor(s => chainReason(s, id));
  const tip = reason ?? CHAIN;
  if (compact)
    return (
      <IconButton
        icon="plus"
        size="sm"
        label={CHAIN}
        title={tip}
        tip
        disabled={!!reason}
        onClick={() => askChain(store, id)}
      />
    );
  return (
    <Button
      size="xs"
      tone="glass"
      variant="ghost"
      icon="plus"
      data-tip={tip}
      aria-label={CHAIN}
      disabled={!!reason}
      onClick={() => askChain(store, id)}
    >
      Enchaîner
    </Button>
  );
}

export function Banner({ compact }: { compact: boolean }) {
  const view = useLevelDoc();
  const index = useEditor(frameIndexOf);
  const selection = useEditor(s => s.selection);
  const profile = useEditor(s => s.profile);
  const playing = useEditor(s => s.playing);
  const evo = playing ? null : evolutionOf(view, index, selection, profile);
  return evo && <BannerRow evo={evo} compact={compact} />;
}

/** What makes the full row wider or narrower: measured again when it changes. */
function contentKey(evo: EvolutionModel) {
  return [evo.layer.id, evo.steps.length, evo.step, evo.ease, evo.text && textWords(evo.text), evo.faded].join('|');
}

function BannerRow({ evo, compact }: { evo: EvolutionModel; compact: boolean }) {
  const store = useEditorStore();
  const place = useRef<HTMLDivElement>(null);
  const row = useRef<HTMLDivElement>(null);
  const key = contentKey(evo);
  const tooWide = useTooWide(place, row, key);
  const tight = compact || tooWide;
  return (
    <div ref={place} className="draw-banner-place">
      <Glass
        ref={row}
        className="draw-banner"
        role="toolbar"
        aria-label={`Évolution de ${evo.layer.name}`}
        data-full={!tight}
        data-key={key}
      >
        <Steps evo={evo} />
        <PassageMenu layer={evo.layer.id} k={evo.k} passage={evo.key} ease={evo.ease} compact={tight} />
        {evo.text && <TextModeMenu layer={evo.layer.id} k={evo.k} text={evo.text} compact={tight} />}
        {evo.faded && (
          <span className="draw-banner-note" role="note" aria-label={FADED} data-tip={tight ? FADED : undefined}>
            {tight ? <Icon name="info" /> : FADED}
          </span>
        )}
        <ChainButton id={evo.layer.id} compact={tight} />
        <IconButton
          icon="close"
          size="sm"
          label="Retirer l’évolution (garder l’état de cette image)"
          tip
          onClick={() => stopEvolution(store, evo.layer.id)}
        />
      </Glass>
    </div>
  );
}
