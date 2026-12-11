// The evolution's banner (spec « Évolution : le bandeau et les étapes »; design.md § 11): above the board when the
// chosen layer evolves, a glass bar « ◆ Début | Fin ◆ · Douce ▾ · ✕ » — the steps, each taking the playhead there and
// pressed when it is there; more than two: two buttons (`stepNav`: « ◆ Début » or « ‹ Précédent », « Suivant › » or
// « Fin ◆ »; held 2 s or with Maj, Précédent and Suivant go to the end) and between them the step's name, « 2 » or
// « Étape 2/5 », shown only when the row has room for it (oneRow.ts; never compact; the group's description says it
// always) —; the evolution's ease and the passage's options (PassageMenu), a text's mode (TextModeMenu), the note
// « Formes trop différentes : fondu », « Enchaîner » (a new passage after the « Fin »: motion/chain.ts, greyed at 8
// steps or locked), and ✕ (the evolution gone, the current frame's state kept; Annuler brings it back). Centred over
// the free area, its content's width on one row, never wrapped: the step's name goes first when its words do not fit,
// then it goes compact as in a narrow or low panel (oneRow.ts: the ease by its curve only, a text's mode in the
// passage's « ▾ » menu — decision 41 —, the note in a tip). Hidden while playing, and by a profile without
// evolutions.
import type { Id } from '@slopesque/draw';
import { useRef } from 'react';
import { Button, Glass, Icon, IconButton, Segmented, useLongPress } from '../../../../design';
import { useLevelDoc, useEditor, useEditorStore } from '../store/context';
import { frameIndexOf } from '../store/levels';
import { askChain, chainReason } from './chain';
import { LOCKED } from './menu';
import { evolutionOf, stepNav, textWords, type EvolutionModel, type StepNavButton } from './model';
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

/** « ◆ Début », « ‹ Précédent », « Suivant › », « Fin ◆ »: a click to its step, a long press (or Maj) to `edge`. */
function StepButton({ b, edge, layer, compact }: { b: StepNavButton; edge: number; layer: Id; compact: boolean }) {
  const store = useEditorStore();
  const press = useLongPress(
    () => goToStep(store, layer, b.to),
    () => goToStep(store, layer, edge),
  );
  return (
    <Button
      size="xs"
      tone="glass"
      variant="ghost"
      pressed={b.end ? b.pressed : undefined}
      aria-label={compact && b.short !== b.word ? b.word : undefined}
      data-tip={b.tip ?? undefined}
      {...press}
    >
      {compact ? b.short : b.word}
    </Button>
  );
}

function Steps({ evo, compact }: { evo: EvolutionModel; compact: boolean }) {
  const store = useEditorStore();
  const n = evo.steps.length;
  const go = (k: number) => goToStep(store, evo.layer.id, k);
  if (n <= 2)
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
  const nav = stepNav(n, evo.step, evo.k);
  const layer = evo.layer.id;
  return (
    <span className="draw-banner-steps" role="group" aria-label="Étapes" aria-description={nav.name ?? undefined}>
      <StepButton b={nav.before} edge={0} layer={layer} compact={compact} />
      {nav.name && !compact && (
        <span className="draw-banner-step" data-optional aria-hidden>
          {nav.name}
        </span>
      )}
      <StepButton b={nav.after} edge={n - 1} layer={layer} compact={compact} />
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
  return [evo.layer.id, evo.steps.length, evo.step, evo.k, evo.ease, evo.text && textWords(evo.text), evo.faded].join(
    '|',
  );
}

function BannerRow({ evo, compact }: { evo: EvolutionModel; compact: boolean }) {
  const store = useEditorStore();
  const place = useRef<HTMLDivElement>(null);
  const row = useRef<HTMLDivElement>(null);
  const key = contentKey(evo);
  const tooWide = useTooWide(place, row, key);
  const tight = compact || tooWide;
  const locked = !!evo.layer.locked;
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
        <Steps evo={evo} compact={tight} />
        <PassageMenu
          layer={evo.layer.id}
          k={evo.k}
          passage={evo.key}
          ease={evo.ease}
          text={tight ? evo.text : null}
          locked={locked}
          compact={tight}
        />
        {evo.text && !tight && <TextModeMenu layer={evo.layer.id} k={evo.k} text={evo.text} locked={locked} />}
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
          title={locked ? LOCKED : undefined}
          tip
          disabled={locked}
          onClick={() => stopEvolution(store, evo.layer.id)}
        />
      </Glass>
    </div>
  );
}
