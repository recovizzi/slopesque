// The table's bar (openspec: add-richtext-app, « Tableaux », mockup 07c, 07d, 07i): above the table, on its right,
// while the caret is in it — a row above, below, delete the row | a column left, right, delete the column | « ⋯ »
// (header row, header column, the selected cells' alignment, horizontal and vertical — the caret's cell or a cell
// selection, a merged cell like any other —, merge the selected cells, split a merged cell) | delete the table (asked
// first). Aiming at a delete tints what would go (no confirmation: Ctrl+Z). Narrow (under 420 px): « Ligne ▾ »,
// « Colonne ▾ ».
import type { Editor } from '@tiptap/core';
import { useEditorState } from '@tiptap/react';
import { useState, type ReactNode } from 'react';
import { RICH_DOC_LIMITS, type DocAlign, type DocVAlign } from '@slopesque/shared';
import { Button, ConfirmDialog, IconButton, Menu, MenuItem, Popover, type IconName } from '../../../design';
import { ALIGN_KEYS, alignAt, setCells } from './align';
import { doom, keep, tableAt } from './table';

type Act = { icon: IconName; label: string; run: () => void; doom?: 'row' | 'col'; off?: string };

const ALIGNS: { a: DocAlign; icon: IconName; label: string }[] = [
  { a: 'left', icon: 'alignLeft', label: 'Aligner à gauche' },
  { a: 'center', icon: 'alignCenter', label: 'Centrer' },
  { a: 'right', icon: 'alignRight', label: 'Aligner à droite' },
];
const VALIGNS: { a: DocVAlign; icon: IconName; label: string }[] = [
  { a: 'top', icon: 'valignTop', label: 'En haut' },
  { a: 'middle', icon: 'valignMiddle', label: 'Au milieu' },
  { a: 'bottom', icon: 'valignBottom', label: 'En bas' },
];

function Pop({
  trigger,
  label,
  children,
}: {
  trigger: (open: boolean, toggle: () => void) => ReactNode;
  label: string;
  children: (close: () => void) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Popover open={open} onClose={() => setOpen(false)} trigger={trigger(open, () => setOpen(!open))}>
      <Menu side="bottom" label={label}>
        {children(() => setOpen(false))}
      </Menu>
    </Popover>
  );
}

const FULL_COLS = `${RICH_DOC_LIMITS.tableCols} colonnes au plus.`,
  FULL_ROWS = `${RICH_DOC_LIMITS.tableRows} lignes au plus.`;

export function TableBar({
  editor,
  narrow,
  full,
}: {
  editor: Editor;
  narrow: boolean;
  full: { col: boolean; row: boolean };
}) {
  const s = useEditorState({
    editor,
    selector: ({ editor: e }) => {
      const t = tableAt(e.state);
      const rows: { firstChild: { type: { name: string } } | null }[] = [];
      t?.node.forEach(r => rows.push(r));
      const at = alignAt(e.state);
      return {
        headerRow: !!t && t.node.firstChild!.content.content.every(c => c.type.name === 'tableHeader'),
        headerCol: rows.length > 0 && rows.every(r => r.firstChild?.type.name === 'tableHeader'),
        align: at.align,
        valign: at.valign ?? 'top',
        merge: e.can().mergeCells(),
        split: e.can().splitCell(),
      };
    },
  });
  const [asking, setAsking] = useState(false);
  const run = () => editor.chain().focus();
  const row: Act[] = [
    {
      icon: 'rowAbove',
      label: 'Insérer une ligne au-dessus',
      run: () => run().addRowBefore().run(),
      off: full.row ? FULL_ROWS : undefined,
    },
    {
      icon: 'rowBelow',
      label: 'Insérer une ligne en dessous',
      run: () => run().addRowAfter().run(),
      off: full.row ? FULL_ROWS : undefined,
    },
    { icon: 'rowRemove', label: 'Supprimer la ligne', run: () => run().deleteRow().run(), doom: 'row' },
  ];
  const col: Act[] = [
    {
      icon: 'colLeft',
      label: 'Insérer une colonne à gauche',
      run: () => run().addColumnBefore().run(),
      off: full.col ? FULL_COLS : undefined,
    },
    {
      icon: 'colRight',
      label: 'Insérer une colonne à droite',
      run: () => run().addColumnAfter().run(),
      off: full.col ? FULL_COLS : undefined,
    },
    { icon: 'colRemove', label: 'Supprimer la colonne', run: () => run().deleteColumn().run(), doom: 'col' },
  ];
  const aim = (a: Act) =>
    a.doom
      ? {
          onMouseEnter: () => doom(editor, a.doom!),
          onMouseLeave: () => doom(editor, null),
          onFocus: () => doom(editor, a.doom!),
          onBlur: () => doom(editor, null),
        }
      : {};
  const icons = (acts: Act[]) =>
    acts.map(a => (
      <IconButton
        key={a.icon}
        icon={a.icon}
        label={a.label}
        title={a.off ? `${a.label} · ${a.off}` : a.label}
        size="sm"
        tip
        className={a.doom && 'rt-table-del'}
        aria-disabled={a.off ? true : undefined}
        onClick={() => !a.off && a.run()}
        {...aim(a)}
      />
    ));
  const menu = (name: string, icon: IconName, acts: Act[]) => (
    <Pop
      label={name}
      trigger={(open, toggle) => (
        <Button size="xs" variant="ghost" icon={icon} aria-haspopup="menu" aria-expanded={open} onClick={toggle}>
          {name} ▾
        </Button>
      )}
    >
      {close =>
        acts.map(a => (
          <MenuItem key={a.icon} icon={a.icon} disabled={!!a.off} tip={a.off} onClick={() => (close(), a.run())}>
            {a.label}
          </MenuItem>
        ))
      }
    </Pop>
  );
  return (
    <div className="rt-table-bar" role="toolbar" aria-label="Tableau" contentEditable={false} onMouseDown={keep}>
      {narrow ? menu('Ligne', 'rowBelow', row) : icons(row)}
      {!narrow && <span className="rt-table-sep" />}
      {narrow ? menu('Colonne', 'colRight', col) : icons(col)}
      <span className="rt-table-sep" />
      <Pop
        label="Plus d’options du tableau"
        trigger={(open, toggle) => (
          <IconButton
            icon="more"
            label="Plus d’options du tableau"
            size="sm"
            tip
            aria-haspopup="menu"
            aria-expanded={open}
            onClick={toggle}
          />
        )}
      >
        {close => {
          const item = (f: () => void) => () => (close(), f());
          return (
            <>
              <MenuItem icon="headerRow" checked={s.headerRow} onClick={item(() => run().toggleHeaderRow().run())}>
                Première ligne d’en-tête
              </MenuItem>
              <MenuItem icon="headerCol" checked={s.headerCol} onClick={item(() => run().toggleHeaderColumn().run())}>
                Première colonne d’en-tête
              </MenuItem>
              {ALIGNS.map(x => (
                <MenuItem
                  key={x.a}
                  icon={x.icon}
                  keys={ALIGN_KEYS[x.a]}
                  checked={s.align === x.a}
                  onClick={item(() => setCells(editor, { align: x.a === 'left' ? null : x.a }))}
                >
                  {x.label}
                </MenuItem>
              ))}
              {VALIGNS.map(x => (
                <MenuItem
                  key={x.a}
                  icon={x.icon}
                  checked={s.valign === x.a}
                  onClick={item(() => setCells(editor, { valign: x.a === 'top' ? null : x.a }))}
                >
                  {x.label}
                </MenuItem>
              ))}
              <MenuItem
                icon="merge"
                disabled={!s.merge}
                tip={s.merge ? undefined : 'Sélectionne d’abord plusieurs cellules (glisser, ou Maj+clic).'}
                onClick={item(() => run().mergeCells().run())}
              >
                Fusionner les cellules
              </MenuItem>
              <MenuItem
                icon="split"
                disabled={!s.split}
                tip={s.split ? undefined : 'Seule une cellule fusionnée se scinde.'}
                onClick={item(() => run().splitCell().run())}
              >
                Scinder la cellule
              </MenuItem>
            </>
          );
        }}
      </Pop>
      <IconButton
        icon="trash"
        label="Supprimer le tableau"
        size="sm"
        tip
        className="rt-table-del"
        onClick={() => setAsking(true)}
      />
      {asking && (
        <ConfirmDialog
          title="Supprimer le tableau ?"
          confirm="Supprimer"
          onCancel={() => setAsking(false)}
          onConfirm={() => {
            setAsking(false);
            run().deleteTable().run();
          }}
        >
          Le tableau et tout ce qu’il contient partent du document (Ctrl+Z le rend).
        </ConfirmDialog>
      )}
    </div>
  );
}
