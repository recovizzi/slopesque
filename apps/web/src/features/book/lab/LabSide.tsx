// The lab's side panel: the book shown (shape, binding, pages, definition, a file), the background and the quality, the
// scenarios, the debugging helpers and the engine's numbers (F-107), the GPU check of the curl, the colour fidelity
// measured on the demo book's chart (T-133), the preset's JSON
// (F-106) and its live settings (the Tweakpane, mounted in `paneBox`).
import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { Background, BookShape } from '@slopesque/book';
import {
  DEFAULT_PRESET,
  type BookEngine,
  type EngineBinding,
  type EngineBook,
  type Quality,
} from '@slopesque/book-reader';
import {
  colourFidelity,
  curlEquivalence,
  engineNumbers,
  FIDELITY_MAX_MEAN,
  type DebugFlags,
  type DebugLayer,
  type LabPasses,
} from '@slopesque/book-reader/lab';
import { Button, Field, FileInput, Note, ScrollArea, Select, Stack, Switch } from '../../../design';
import { DEMO_BACKGROUNDS } from '@slopesque/book-reader/demo';
import { drawnLabBook, openBookFile, type Opened } from './book-file';
import type { PresetPane } from './pane';
import { SCENARIOS, type Scenario } from './scenarios';

export interface LabChoice {
  shape: BookShape;
  binding: EngineBinding;
  pages: number;
  background: Background['kind'];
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
  onChoice: (c: Partial<LabChoice>) => void;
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
/** The bindings the lab shows: hard, or soft in either finish (its look's values are the preset's `softCover`). */
const LAB_BINDINGS: readonly { key: string; binding: EngineBinding; label: string }[] = [
  { key: 'hardcover', binding: { kind: 'hardcover' }, label: 'Relié' },
  { key: 'print', binding: { kind: 'softcover', finish: 'print' }, label: 'Non relié · impression' },
  { key: 'paper', binding: { kind: 'softcover', finish: 'paper' }, label: 'Non relié · papier' },
];

/** A binding by its key in the lab (`hardcover`, `print`, `paper`; anything else: hard). */
export const labBinding = (key: string | null): EngineBinding =>
  LAB_BINDINGS.find(b => b.key === key)?.binding ?? { kind: 'hardcover' };

const bindingKey = (b: EngineBinding): string => (b.kind === 'softcover' ? b.finish : 'hardcover');

const BG_LABEL: Readonly<Record<Background['kind'], string>> = { solid: 'Uni', starry: 'Étoilé', snow: 'Neige' };
const DEBUG_LABEL: Readonly<Record<keyof DebugFlags, string>> = {
  wireframe: 'Maillage des feuilles',
  foldAxis: 'Axe du pli',
  anchor: 'Point d’accroche',
  hitBoxes: 'Boîtes de collision',
};

/** The groups of the preset that differ from the default: the book's override. */
function overrides(p: object): Record<string, unknown> {
  const base: Record<string, unknown> = { ...DEFAULT_PRESET };
  return Object.fromEntries(Object.entries(p).filter(([k, v]) => JSON.stringify(v) !== JSON.stringify(base[k])));
}

export function LabSide(p: Props) {
  const file = useRef<HTMLInputElement>(null);
  const [bg, setBg] = useState(p.choice.background);
  const [quality, setQuality] = useState<Quality>('high');
  const [flags, setFlags] = useState<DebugFlags>({ wireframe: false, foldAxis: false, anchor: false, hitBoxes: false });
  const [extras, setExtras] = useState({ ao: false, dof: false });
  const [stats, setStats] = useState('');
  const [message, setMessage] = useState<{ tone: 'ok' | 'alert'; text: string } | null>(null);

  useEffect(() => {
    let drawn = 0;
    let at = performance.now();
    const id = setInterval(() => {
      const e = p.engine();
      if (!e) return;
      const now = performance.now();
      const fps = ((e.drawn - drawn) * 1000) / (now - at);
      drawn = e.drawn;
      at = now;
      const n = engineNumbers(e);
      setStats(`${fps.toFixed(0)} img/s · ${n.textureMb.toFixed(1)} Mo GPU · ${n.calls} appels · qualité ${n.quality}`);
    }, 500);
    return () => clearInterval(id);
  }, [p]);

  const copy = (value: unknown, what: string) =>
    void navigator.clipboard
      .writeText(JSON.stringify(value, null, 2))
      .then(() => setMessage({ tone: 'ok', text: `${what} copié.` }))
      .catch(() => setMessage({ tone: 'alert', text: 'Copie refusée par le navigateur.' }));

  const opened = (r: Opened) => {
    if (r.ok) p.onBook(r.book);
    setMessage(r.ok ? { tone: 'ok', text: `« ${r.book.title} » ouvert.` } : { tone: 'alert', text: r.why });
  };

  return (
    <aside className="book-lab-side">
      <ScrollArea className="book-lab-scroll" viewClassName="book-lab-side-view">
        <Stack gap={5}>
          <h1 className="book-lab-title">Ma Petite Histoire · labo du moteur</h1>
          <Stack dir="row" gap={3} wrap>
            <Field label="Livre">
              <Select
                value={p.choice.shape}
                options={p.shapes.map(s => ({ value: s, label: SHAPE_LABEL[s] }))}
                onChange={v => p.onChoice({ shape: p.shapes.find(s => s === v) ?? 'square' })}
              />
            </Field>
            <Field label="Reliure">
              <Select
                value={bindingKey(p.choice.binding)}
                options={LAB_BINDINGS.map(b => ({ value: b.key, label: b.label }))}
                onChange={v => p.onChoice({ binding: labBinding(String(v)) })}
              />
            </Field>
            <Field label="Pages">
              <Select
                value={p.choice.pages}
                options={[4, 12, 24, 48, 120].map(n => ({ value: n, label: String(n) }))}
                onChange={v => p.onChoice({ pages: Number(v) })}
              />
            </Field>
            <Field label="Définition">
              <Select
                value={p.choice.side}
                options={[1024, 2048, 3072].map(n => ({ value: n, label: `${n} px` }))}
                onChange={v => p.onChoice({ side: Number(v) })}
              />
            </Field>
          </Stack>
          <Stack dir="row" gap={3} wrap>
            <Field label="Fond">
              <Select
                value={bg}
                options={(['solid', 'starry', 'snow'] as const).map(k => ({ value: k, label: BG_LABEL[k] }))}
                onChange={v => {
                  const kind = v === 'solid' || v === 'snow' ? v : 'starry';
                  setBg(kind);
                  p.engine()?.setBackground(DEMO_BACKGROUNDS[kind]);
                }}
              />
            </Field>
            <Field label="Qualité">
              <Select
                value={quality}
                options={(['high', 'medium', 'low'] as const).map(q => ({ value: q, label: q }))}
                onChange={v => {
                  const q = v === 'medium' || v === 'low' ? v : 'high';
                  setQuality(q);
                  p.engine()?.setQuality(q);
                }}
              />
            </Field>
          </Stack>
          <Stack dir="row" gap={3} wrap>
            <Button size="sm" variant="ghost" icon="upload" onClick={() => file.current?.click()}>
              Ouvrir un livre…
            </Button>
            <FileInput ref={file} accept=".html,.json,.mph" onFiles={([f]) => void openBookFile(f!).then(opened)} />
            <Button
              size="sm"
              variant="ghost"
              icon="spreads"
              onClick={() => void drawnLabBook(p.choice.shape).then(opened)}
            >
              Livre dessiné
            </Button>
          </Stack>
          <Stack gap={2}>
            <h2 className="book-lab-heading">Scénarios</h2>
            {SCENARIOS.map(s => (
              <Button key={s.id} size="sm" variant="ghost" onClick={() => p.onScenario(s.id)}>
                {s.label}
              </Button>
            ))}
          </Stack>
          <Stack gap={2}>
            {(Object.keys(DEBUG_LABEL) as (keyof DebugFlags)[]).map(k => (
              <Switch
                key={k}
                label={DEBUG_LABEL[k]}
                checked={flags[k]}
                onChange={on => {
                  setFlags(f => ({ ...f, [k]: on }));
                  p.debug()?.set({ [k]: on });
                }}
              />
            ))}
            <Switch
              label="Occlusion ambiante (GTAO)"
              checked={extras.ao}
              onChange={on => {
                setExtras(x => ({ ...x, ao: on }));
                p.passes()?.setAo(on);
              }}
            />
            <Switch
              label="Profondeur de champ"
              checked={extras.dof}
              onChange={on => {
                setExtras(x => ({ ...x, dof: on }));
                p.passes()?.setDof(on);
              }}
            />
          </Stack>
          <Note className="book-lab-stats">{stats || '…'}</Note>
          <Stack dir="row" gap={3} wrap>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                const e = p.engine();
                const r = e ? curlEquivalence(e.stage.renderer) : null;
                if (r)
                  setMessage({
                    tone: r.maxError < 1e-3 ? 'ok' : 'alert',
                    text: `Courbure GLSL ↔ TS : écart max ${r.maxError.toExponential(2)} cm (${r.folds} plis × ${r.points} points).`,
                  });
              }}
            >
              Vérifier la courbure
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                const e = p.engine();
                if (e)
                  void colourFidelity(e).then(r =>
                    setMessage({
                      tone: r.mean <= FIDELITY_MAX_MEAN ? 'ok' : 'alert',
                      text: `Couleurs connues (dernière page du livre d’exemple) : ΔE2000 moyen ${r.mean.toFixed(2)}, max ${r.max.toFixed(2)} (seuil ${FIDELITY_MAX_MEAN}).`,
                    }),
                  );
              }}
            >
              Mesurer les couleurs
            </Button>
            <Button size="sm" variant="ghost" onClick={() => copy(p.pane()?.current(), 'Préréglage')}>
              Copier le JSON
            </Button>
            <Button size="sm" variant="ghost" onClick={() => copy(overrides(p.pane()?.current() ?? {}), 'Surcharge')}>
              Copier la surcharge
            </Button>
            <Button size="sm" variant="ghost" onClick={() => p.pane()?.reset(DEFAULT_PRESET)}>
              Réinitialiser
            </Button>
          </Stack>
          {message && <Note tone={message.tone}>{message.text}</Note>}
          {p.children}
        </Stack>
      </ScrollArea>
    </aside>
  );
}
