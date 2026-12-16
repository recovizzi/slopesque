// Insérer (M; openspec add-book-app « Insérer », a host's tool: HOST_TOOLS, never in the Dessin's own profile): its
// options offer an image — a file chosen, centred, covering the canvas, its ratio kept — and what the host's pickers
// give (host.ts `InsertPlugin`; a book's page: a sticker of the room, an emoji), centred, its longest side a third of
// the canvas's shorter one. Each one enters as a pasted file does (import/imports.ts: the layers' limit, the project's
// weight, a file refused said to the host), a new image layer, chosen: while the tool is active the canvas is
// Sélection's, so it is moved and sized at once like any layer.
import { useRef, useState, type MouseEvent } from 'react';
import type { PictureFit } from '@slopesque/draw';
import { Button, FileInput, IconButton, type IconName } from '../../../../design';
import type { InsertKind } from '../host';
import { importFiles } from '../import/imports';
import { useSay } from '../say';
import { useEditor, useEditorStore } from '../store/context';
import type { OptionsProps } from './option-parts';
import { defineTool } from './types';

const CHOICES: Record<'image' | InsertKind, { icon: IconName; label: string }> = {
  image: { icon: 'image', label: 'Image' },
  sticker: { icon: 'sticker', label: 'Sticker' },
  emoji: { icon: 'smile', label: 'Emoji' },
};

function Choice({
  kind,
  compact,
  open,
  onClick,
}: {
  kind: keyof typeof CHOICES;
  compact: boolean;
  open?: boolean;
  onClick(e: MouseEvent<HTMLButtonElement>): void;
}) {
  const { icon, label } = CHOICES[kind];
  const expanded = open === undefined ? {} : { 'aria-expanded': open };
  return compact ? (
    <IconButton icon={icon} label={label} tone="glass" tip {...expanded} onClick={onClick} />
  ) : (
    <Button tone="glass" variant="ghost" icon={icon} {...expanded} onClick={onClick}>
      {label}
    </Button>
  );
}

function InsertOptions({ compact }: OptionsProps) {
  const store = useEditorStore();
  const insert = useEditor(s => s.host.insert);
  const say = useSay();
  const file = useRef<HTMLInputElement>(null);
  const [asked, setAsked] = useState<{ kind: InsertKind; anchor: HTMLElement } | null>(null);
  const put = (files: readonly Blob[], fit: PictureFit) => void importFiles(store, files, say, fit);
  const Picker = insert?.Picker;
  return (
    <>
      <Choice kind="image" compact={compact} onClick={() => file.current?.click()} />
      {insert?.kinds.map(kind => (
        <Choice
          key={kind}
          kind={kind}
          compact={compact}
          open={asked?.kind === kind}
          onClick={e => setAsked(asked?.kind === kind ? null : { kind, anchor: e.currentTarget })}
        />
      ))}
      <FileInput ref={file} accept="image/*" aria-label="Image à insérer" onFiles={f => put(f.slice(0, 1), 'cover')} />
      {asked && Picker && (
        <Picker
          kind={asked.kind}
          anchor={asked.anchor}
          onPick={picture => {
            setAsked(null);
            put([picture], 'third');
          }}
          onClose={() => setAsked(null)}
        />
      )}
    </>
  );
}

export const insertTool = defineTool({
  id: 'insert',
  label: 'Insérer',
  icon: 'plus',
  group: 'main',
  keys: [{ key: 'm', label: 'Insérer' }],
  defaults: {},
  engine: { kind: 'select' },
  Options: InsertOptions,
  help: {
    body: (
      <p>
        Ajoute une image, centrée, qui recouvre toute la toile sans être déformée ; ou un sticker, un emoji, au centre :
        un calque à déplacer et à redimensionner aussitôt, comme les autres.
      </p>
    ),
  },
});
