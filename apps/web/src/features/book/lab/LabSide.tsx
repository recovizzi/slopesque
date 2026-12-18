// The lab's side panel: the book shown (shape, binding and finish, pages, definition, a file), the background and the
// quality, the scenarios, the debugging helpers (LabChecks.tsx), the engine's numbers (LabStats.tsx) and the preset's
// live settings (the Tweakpane, mounted in `paneBox`).
import { useRef, useState, type ReactNode } from 'react';
import type { Background, BookShape } from '@slopesque/book';
import type { BookEngine, EngineBinding, EngineBook, Quality } from '@slopesque/book-reader';
import type { DebugLayer, LabPasses } from '@slopesque/book-reader/lab';
import { Button, Field, FileInput, Note, ScrollArea, Select, Stack } from '../../../design';
import { drawnLabBook, openBookFile, type Opened } from './book-file';
import { FINISH_LABEL, finishOf, KIND_LABEL, labBinding, type LabKind } from './bindings';
import { LabChecks, LabSwitches, type LabMessage } from './LabChecks';
import { LabStats } from './LabStats';
import type { PresetPane } from './pane';
import { SCENARIOS, type Scenario } from './scenarios';

export interface LabChoice {
  shape: BookShape;
  binding: EngineBinding;
  pages: number;
  background: Background['kind'];
  /** The quality chosen in the list (none yet: the preset's own default, the list showing « high »). */
  quality?: Quality;
  /** The long side of a page's picture. */
  side: number;
}

interface Props {
  choice: LabChoice;
  shapes: readonly BookShape[];
  engine: () => BookEngine | null;
  debug: () => DebugLayer | null;
  passes: () => LabPasses | null;
  pane: () => PresetPane | null;
  /** The book to show changes: a new engine. */
  onChoice: (c: Partial<LabChoice>) => void;
  /** The background or the quality changes: the engine in place, the choice kept for the next ones. */
  onLook: (c: Partial<Pick<LabChoice, 'background' | 'quality'>>) => void;
  onBook: (book: EngineBook) => void;
  onScenario: (id: Scenario) => void;
  /** The preset's live settings (their box). */
  children: ReactNode;
}

const SHAPE_LABEL: Readonly<Record<BookShape, string>> = {
  square: 'Carré',
  portrait: 'Portrait',
  landscape: 'Paysage',
};
const BG_LABEL: Readonly<Record<Background['kind'], string>> = { solid: 'Uni', starry: 'Étoilé', snow: 'Neige' };

type Choices = Pick<Props, 'choice' | 'onChoice'>;

function BookPickers({ choice, shapes, onChoice }: Choices & { shapes: readonly BookShape[] }) {
  return (
    <Stack dir="row" gap={3} wrap>
      <Field label="Livre">
        <Select
          value={choice.shape}
          options={shapes.map(s => ({ value: s, label: SHAPE_LABEL[s] }))}
          onChange={v => onChoice({ shape: shapes.find(s => s === v) ?? 'square' })}
        />
      </Field>
      <Field label="Reliure">
        <Select
          value={choice.binding.kind}
          options={(Object.keys(KIND_LABEL) as LabKind[]).map(k => ({ value: k, label: KIND_LABEL[k] }))}
          onChange={v => onChoice({ binding: labBinding(String(v), finishOf(choice.binding)) })}
        />
      </Field>
      {choice.binding.kind !== 'hardcover' && (
        <Field label="Couverture">
          <Select
            value={finishOf(choice.binding)}
            options={(['print', 'paper'] as const).map(f => ({ value: f, label: FINISH_LABEL[f] }))}
            onChange={v => onChoice({ binding: labBinding(choice.binding.kind, String(v)) })}
          />
        </Field>
      )}
      <Field label="Pages">
        <Select
          value={choice.pages}
          options={[4, 12, 24, 48, 120].map(n => ({ value: n, label: String(n) }))}
          onChange={v => onChoice({ pages: Number(v) })}
        />
      </Field>
      <Field label="Définition">
        <Select
          value={choice.side}
          options={[1024, 2048, 3072].map(n => ({ value: n, label: `${n} px` }))}
          onChange={v => onChoice({ side: Number(v) })}
        />
      </Field>
    </Stack>
  );
}

function LookPickers({ choice, onLook }: Pick<Props, 'choice' | 'onLook'>) {
  return (
    <Stack dir="row" gap={3} wrap>
      <Field label="Fond">
        <Select
          value={choice.background}
          options={(['solid', 'starry', 'snow'] as const).map(k => ({ value: k, label: BG_LABEL[k] }))}
          onChange={v => onLook({ background: v === 'solid' || v === 'snow' ? v : 'starry' })}
        />
      </Field>
      <Field label="Qualité">
        <Select
          value={choice.quality ?? 'high'}
          options={(['high', 'medium', 'low'] as const).map(q => ({ value: q, label: q }))}
          onChange={v => onLook({ quality: v === 'medium' || v === 'low' ? v : 'high' })}
        />
      </Field>
    </Stack>
  );
}

function BookSources({
  shape,
  onBook,
  say,
}: {
  shape: BookShape;
  onBook: Props['onBook'];
  say: (m: LabMessage) => void;
}) {
  const file = useRef<HTMLInputElement>(null);
  const opened = (r: Opened) => {
    if (r.ok) onBook(r.book);
    say(r.ok ? { tone: 'ok', text: `« ${r.book.title} » ouvert.` } : { tone: 'alert', text: r.why });
  };
  return (
    <Stack dir="row" gap={3} wrap>
      <Button size="sm" variant="ghost" icon="upload" onClick={() => file.current?.click()}>
        Ouvrir un livre…
      </Button>
      <FileInput ref={file} accept=".html,.json,.mph" onFiles={([f]) => void openBookFile(f!).then(opened)} />
      <Button size="sm" variant="ghost" icon="spreads" onClick={() => void drawnLabBook(shape).then(opened)}>
        Livre dessiné
      </Button>
    </Stack>
  );
}

export function LabSide(p: Props) {
  const [message, setMessage] = useState<LabMessage | null>(null);
  return (
    <aside className="book-lab-side">
      <ScrollArea className="book-lab-scroll" viewClassName="book-lab-side-view">
        <Stack gap={5}>
          <h1 className="book-lab-title">Ma Petite Histoire · labo du moteur</h1>
          <BookPickers choice={p.choice} shapes={p.shapes} onChoice={p.onChoice} />
          <LookPickers choice={p.choice} onLook={p.onLook} />
          <BookSources shape={p.choice.shape} onBook={p.onBook} say={setMessage} />
          <Stack gap={2}>
            <h2 className="book-lab-heading">Scénarios</h2>
            {SCENARIOS.map(s => (
              <Button key={s.id} size="sm" variant="ghost" onClick={() => p.onScenario(s.id)}>
                {s.label}
              </Button>
            ))}
          </Stack>
          <LabSwitches debug={p.debug} passes={p.passes} />
          <LabStats engine={p.engine} />
          <LabChecks engine={p.engine} pane={p.pane} say={setMessage} />
          {message && <Note tone={message.tone}>{message.text}</Note>}
          {p.children}
        </Stack>
      </ScrollArea>
    </aside>
  );
}
