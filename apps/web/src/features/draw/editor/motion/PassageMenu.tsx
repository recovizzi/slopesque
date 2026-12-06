// The banner's « Douce ▾ » (spec « Évolution : le bandeau et les étapes », « le sens de la rotation »): the options of
// the passage where the playhead is, in a menu opened under it, in titled sections — « Amorti »: the ease among six,
// each with its small curve (`EaseCurve`); « Rotation »: the sense « horaire | antihoraire » (one choice, a Segmented
// in the menu) and « Tours » (0 to 20). Each choice is one step (motion/
// start.ts); a chosen ease becomes the next evolution's. Compact (a narrow or low panel), its button shows the curve
// only.
import { MAX_TURNS, type Ease, type Id, type MotionKey, type Spin } from '@slopesque/draw';
import { useState } from 'react';
import { Button, Icon, IconButton, Menu, MenuItem, MenuSection, Popover, Segmented } from '../../../../design';
import { useEditorStore } from '../store/context';
import { EaseCurve } from './EaseCurve';
import { EASE_ORDER, EASE_WORDS } from './model';
import { setPassageOf } from './start';

const SPINS: { value: Spin; label: string }[] = [
  { value: 'cw', label: 'horaire' },
  { value: 'ccw', label: 'antihoraire' },
];

export interface PassageProps {
  layer: Id;
  /** The passage (from step k to step k + 1) and its first step's options. */
  k: number;
  passage: MotionKey;
}

/** The passage's options as menu entries (here, and in a ◆'s menu: motion/StepMarks.tsx); `onDone` after an ease. */
export function PassageItems({ layer, k, passage, onDone }: PassageProps & { onDone: () => void }) {
  const store = useEditorStore();
  const set = (patch: { ease?: Ease; spin?: Spin; turns?: number }) => setPassageOf(store, layer, k, patch);
  const { ease, spin, turns } = passage;
  return (
    <>
      <MenuSection title="Amorti">
        {EASE_ORDER.map(e => (
          <MenuItem
            key={e}
            checked={e === ease}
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
      <MenuSection title="Rotation">
        <Segmented
          menu
          tone="glass"
          size="xs"
          label="Sens"
          options={SPINS}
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
            disabled={turns <= 0}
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
            disabled={turns >= MAX_TURNS}
            onClick={() => set({ turns: turns + 1 })}
          />
        </div>
      </MenuSection>
    </>
  );
}

export function PassageMenu({ layer, k, passage, compact }: PassageProps & { compact: boolean }) {
  const [open, setOpen] = useState(false);
  const word = EASE_WORDS[passage.ease];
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
          data-tip={compact ? `Amorti : ${word}` : undefined}
          onClick={() => setOpen(!open)}
        >
          <EaseCurve ease={passage.ease} />
          {!compact && word}
          <Icon name="chevronDown" />
        </Button>
      }
    >
      <Menu side="bottom" label="Passage" className="draw-banner-menu">
        <PassageItems layer={layer} k={k} passage={passage} onDone={() => setOpen(false)} />
      </Menu>
    </Popover>
  );
}
