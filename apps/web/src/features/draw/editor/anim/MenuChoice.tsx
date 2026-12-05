// A choice among a few inside a menu, on one row: « Appliquer à : Image | Sélection | Toutes », « Visible : sur la
// sélection | sur toutes ». A group of the menu whose options are menu items (the menu's arrows reach them), the chosen
// one pressed; an option closes nothing by itself (its owner decides).
import { Button } from '../../../../design';

export interface MenuChoiceProps<T extends string> {
  label: string;
  options: readonly { value: T; label: string; title?: string }[];
  /** The chosen option (null: none, a layer with another span). */
  value: T | null;
  onChange: (value: T) => void;
}

export function MenuChoice<T extends string>({ label, options, value, onChange }: MenuChoiceProps<T>) {
  return (
    <div className="draw-menu-choice" role="group" aria-label={label}>
      <span>{label} :</span>
      {options.map(o => (
        <Button
          key={o.value}
          size="xs"
          tone="glass"
          variant="ghost"
          role="menuitem"
          title={o.title}
          pressed={o.value === value}
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </Button>
      ))}
    </div>
  );
}
