// « Tableau » (openspec: add-richtext-app, « Tableaux », mockup 07a): its button in the tools opens « Nouveau tableau »
// at its right — an 8 × 8 grid to hover (the size follows the pointer or the focus, « 4 × 5 · 4 colonnes, 5 lignes »,
// the first row darker for the header; a click creates), Colonnes and Lignes with − / + (8 columns, 40 rows at most),
// « Première ligne d'en-tête » (checked), « Créer le tableau ». Greyed with its reason in a cell or past 5 tables.
import { useState } from 'react';
import { RICH_DOC_LIMITS } from '@slopesque/shared';
import {
  Button,
  Checkbox,
  cls,
  Field,
  IconButton,
  Panel,
  PanelHead,
  Popover,
  Pressable,
  TextInput,
} from '../../../design';

const L = RICH_DOC_LIMITS;
const GRID = 8;
const plural = (n: number, one: string) => `${n} ${one}${n > 1 ? 's' : ''}`;

function Stepper({
  label,
  value,
  max,
  onChange,
}: {
  label: string;
  value: number;
  max: number;
  onChange: (n: number) => void;
}) {
  const set = (n: number) => onChange(Math.min(max, Math.max(1, n)));
  return (
    <Field label={label} as="div" className="rt-stepper">
      <span className="rt-stepper-row">
        <IconButton
          icon="minus"
          label={`${label} : une de moins`}
          size="sm"
          disabled={value <= 1}
          onClick={() => set(value - 1)}
        />
        <TextInput
          aria-label={label}
          inputMode="numeric"
          value={String(value)}
          onChange={e => {
            const n = Number(e.target.value.replace(/\D/g, ''));
            if (n) set(n);
          }}
        />
        <IconButton
          icon="plus"
          label={`${label} : une de plus`}
          size="sm"
          disabled={value >= max}
          onClick={() => set(value + 1)}
        />
      </span>
    </Field>
  );
}

export function TablePick({
  reason,
  onCreate,
}: {
  reason: string | null;
  onCreate: (cols: number, rows: number, header: boolean) => void;
}) {
  const [open, setOpen] = useState(false);
  const [cols, setCols] = useState(3),
    [rows, setRows] = useState(3),
    [header, setHeader] = useState(true);
  const create = (c: number, r: number) => {
    setOpen(false);
    onCreate(c, r, header);
  };
  return (
    <Popover
      open={open}
      className="rt-pick-wrap"
      onClose={() => setOpen(false)}
      trigger={
        <IconButton
          icon="table"
          label="Tableau"
          title={reason ? `Tableau · ${reason}` : 'Tableau'}
          size="sm"
          tip
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-disabled={reason ? true : undefined}
          onClick={() => !reason && setOpen(!open)}
        />
      }
    >
      <Panel pad="sm" elevated className="rt-table-pick" role="dialog" aria-label="Nouveau tableau">
        <PanelHead
          title="Nouveau tableau"
          aside={<IconButton icon="close" label="Fermer" size="sm" onClick={() => setOpen(false)} />}
        />
        <div className="rt-pick-grid">
          {Array.from({ length: GRID * GRID }, (_, i) => {
            const c = (i % GRID) + 1,
              r = Math.floor(i / GRID) + 1;
            return (
              <Pressable
                key={i}
                className={cls('rt-pick-cell', c <= cols && r <= rows && 'on', r === 1 && header && 'is-head')}
                aria-label={`${c} × ${r}`}
                tabIndex={i ? -1 : 0}
                onMouseEnter={() => (setCols(c), setRows(r))}
                onFocus={() => (setCols(c), setRows(r))}
                onClick={() => create(c, r)}
              />
            );
          })}
        </div>
        <p className="rt-pick-size">
          <strong>
            {cols} × {rows}
          </strong>{' '}
          · {plural(cols, 'colonne')}, {plural(rows, 'ligne')}
        </p>
        <div className="rt-pick-fields">
          <Stepper label="Colonnes" value={cols} max={L.tableCols} onChange={setCols} />
          <Stepper label="Lignes" value={rows} max={L.tableRows} onChange={setRows} />
        </div>
        <Checkbox label="Première ligne d’en-tête" checked={header} onChange={setHeader} />
        <Button icon="table" onClick={() => create(cols, rows)}>
          Créer le tableau
        </Button>
        <p className="rt-pick-note">
          {L.tableCols} colonnes et {L.tableRows} lignes au plus. Coller un tableau (tableur, page web) marche aussi.
        </p>
      </Panel>
    </Popover>
  );
}
