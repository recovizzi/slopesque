// The banner's « Texte : Automatique (Compteur) ▾ » for a text that evolves (spec « Évolution : le texte »): how its
// passage plays — « Automatique » (what it plays said between brackets), « Compteur » (greyed with its reason when
// more than numbers change), « Machine à écrire », « Fondu », « Brouillage » —, one step each. Compact: « Texte ▾ ».
import type { Id } from '@slopesque/draw';
import { useState } from 'react';
import { Button, Icon, Menu, MenuItem, MenuSection, Popover } from '../../../../design';
import { useEditorStore } from '../store/context';
import { LOCKED } from './menu';
import { TEXT_ORDER, TEXT_WORDS, textWords, type TextChoice } from './model';
import { setPassageOf } from './start';

export function TextModeMenu({
  layer,
  k,
  text,
  locked,
  compact,
}: {
  layer: Id;
  k: number;
  text: TextChoice;
  locked: boolean;
  compact: boolean;
}) {
  const store = useEditorStore();
  const [open, setOpen] = useState(false);
  const said = `Texte : ${textWords(text)}`;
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
          aria-label={said}
          disabled={locked}
          data-tip={locked ? LOCKED : compact ? said : undefined}
          onClick={() => setOpen(!open)}
        >
          {compact ? 'Texte' : said}
          <Icon name="chevronDown" />
        </Button>
      }
    >
      <Menu side="bottom" label="Texte" className="draw-banner-menu">
        <MenuSection title="Texte">
          {TEXT_ORDER.map(m => (
            <MenuItem
              key={m}
              checked={m === text.mode}
              disabled={m === 'count' && !text.count}
              tip={m === 'count' && !text.count ? 'Seuls des nombres peuvent changer' : undefined}
              onClick={() => {
                setPassageOf(store, layer, k, { mode: m });
                setOpen(false);
              }}
            >
              {m === 'auto' ? `${TEXT_WORDS.auto} (${TEXT_WORDS[text.plays]})` : TEXT_WORDS[m]}
            </MenuItem>
          ))}
        </MenuSection>
      </Menu>
    </Popover>
  );
}
