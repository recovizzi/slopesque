// The banner's « Douce ▾ » (spec « Évolution : le bandeau et les étapes », « un amorti pour toute l'évolution »), in
// a menu opened under it, in titled sections — « Amorti de toute l'évolution »: the ease among six, each with its
// small curve (`EaseCurve`), for the whole evolution from its « Début » to its « Fin »; « Rotation de ce passage »:
// the sense « horaire | antihoraire » (one choice, a Segmented in the menu) and « Tours » (0 to 20) of the passage
// where the playhead is. Each choice is one step (motion/start.ts); a chosen ease becomes the next evolution's.
// Compact (a narrow or low panel, or a row too wide for its place), its button shows the curve only, and a text's mode
// — then not on the row — is the menu's last section, « Texte » (TextModeMenu's `TextItems`; decision 41), its value
// in the button's tooltip. Never taller than the editor below the banner (a low panel): its sections scroll.
import { MAX_TURNS, type Ease, type Id, type MotionKey, type Spin } from '@slopesque/draw';
import { useState } from 'react';
import {
  Button,
  Icon,
  IconButton,
  Menu,
  MenuItem,
  MenuSection,
  Popover,
  ScrollArea,
  Segmented,
} from '../../../../design';
import { useEditorStore } from '../store/context';
import { EaseCurve } from './EaseCurve';
import { LOCKED } from './menu';
import { EASE_ORDER, EASE_WORDS, textWords, type TextChoice } from './model';
import { setPassageOf } from './start';
import { TextItems } from './TextModeMenu';

const SPINS: { value: Spin; label: string }[] = [
  { value: 'cw', label: 'horaire' },
  { value: 'ccw', label: 'antihoraire' },
];

export interface PassageProps {
  layer: Id;
  /** The passage (from step k to step k + 1) and its first step's options. */
  k: number;
  passage: MotionKey;
  /** The whole evolution's ease. */
  ease: Ease;
  /** The layer is locked: its options are shown greyed, none can change. */
  locked: boolean;
}

/** The passage's options as menu entries (here, and in a ◆'s menu: motion/StepMarks.tsx); `onDone` after an ease. */
export function PassageItems({ layer, k, passage, ease, locked, onDone }: PassageProps & { onDone: () => void }) {
  const store = useEditorStore();
  const set = (patch: { ease?: Ease; spin?: Spin; turns?: number }) => setPassageOf(store, layer, k, patch);
  const { spin, turns } = passage;
  return (
    <>
      <MenuSection title="Amorti de toute l’évolution">
        {EASE_ORDER.map(e => (
          <MenuItem
            key={e}
            checked={e === ease}
            disabled={locked}
            tip={locked ? LOCKED : undefined}
            onClick={() => {
              set({ ease: e });
              onDone();
            }}
          >
            <EaseCurve ease={e} />
            {EASE_WORDS[e]}
          </MenuItem>
        ))}
      </MenuSection>
      <MenuSection title="Rotation de ce passage">
        <Segmented
          menu
          tone="glass"
          size="xs"
          label="Sens"
          options={SPINS.map(o => ({ ...o, disabled: locked }))}
          value={spin}
          onChange={v => set({ spin: v })}
        />
        <div className="draw-menu-row" role="group" aria-label="Tours">
          <span>Tours :</span>
          <IconButton
            icon="minus"
            size="sm"
            label="Un tour de moins"
            role="menuitem"
            disabled={locked || turns <= 0}
            onClick={() => set({ turns: turns - 1 })}
          />
          <output className="draw-banner-turns" aria-live="polite">
            {turns}
          </output>
          <IconButton
            icon="plus"
            size="sm"
            label="Un tour de plus"
            role="menuitem"
            disabled={locked || turns >= MAX_TURNS}
            onClick={() => set({ turns: turns + 1 })}
          />
        </div>
      </MenuSection>
    </>
  );
}

/** `text`: a text's mode, a section of this menu (given only when the row is compact). */
export function PassageMenu({
  layer,
  k,
  passage,
  ease,
  text,
  locked,
  compact,
}: PassageProps & { text: TextChoice | null; compact: boolean }) {
  const [open, setOpen] = useState(false);
  const word = EASE_WORDS[ease];
  const tip = `Amorti : ${word}${text ? ` · Texte : ${textWords(text)}` : ''}`;
  return (
    <Popover
      open={open}
      onClose={() => setOpen(false)}
      className="draw-banner-pop"
      trigger={
        <Button
          size="xs"
          tone="glass"
          variant="ghost"
          aria-haspopup="menu"
          aria-expanded={open}
          aria-label={`Amorti : ${word}`}
          disabled={locked}
          data-tip={locked ? LOCKED : compact ? tip : undefined}
          onClick={() => setOpen(!open)}
        >
          <EaseCurve ease={ease} />
          {!compact && word}
          <Icon name="chevronDown" />
        </Button>
      }
    >
      <Menu side="bottom" label="Passage" className="draw-banner-menu draw-passage-menu">
        <ScrollArea viewClassName="draw-passage-menu-items">
          <PassageItems
            layer={layer}
            k={k}
            passage={passage}
            ease={ease}
            locked={locked}
            onDone={() => setOpen(false)}
          />
          {text && <TextItems layer={layer} k={k} text={text} onDone={() => setOpen(false)} />}
        </ScrollArea>
      </Menu>
    </Popover>
  );
}
