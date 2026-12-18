// The lab's debugging switches and checks: the debug layer's flags, the extra passes, the GPU checks of the curl and
// of the gutter (their GLSL against their TypeScript), the colour fidelity measured on the demo book's chart (T-133),
// the preset's JSON (F-106) and its reset.
import { useState } from 'react';
import { DEFAULT_PRESET, type BookEngine } from '@slopesque/book-reader';
import {
  colourFidelity,
  curlEquivalence,
  gutterEquivalence,
  FIDELITY_MAX_MEAN,
  type DebugFlags,
  type DebugLayer,
  type LabPasses,
} from '@slopesque/book-reader/lab';
import { Button, Stack, Switch } from '../../../design';
import type { PresetPane } from './pane';

export interface LabMessage {
  tone: 'ok' | 'alert';
  text: string;
}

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

export function LabSwitches({ debug, passes }: { debug: () => DebugLayer | null; passes: () => LabPasses | null }) {
  const [flags, setFlags] = useState<DebugFlags>({ wireframe: false, foldAxis: false, anchor: false, hitBoxes: false });
  const [extras, setExtras] = useState({ ao: false, dof: false });
  return (
    <Stack gap={2}>
      {(Object.keys(DEBUG_LABEL) as (keyof DebugFlags)[]).map(k => (
        <Switch
          key={k}
          label={DEBUG_LABEL[k]}
          checked={flags[k]}
          onChange={on => {
            setFlags(f => ({ ...f, [k]: on }));
            debug()?.set({ [k]: on });
          }}
        />
      ))}
      <Switch
        label="Occlusion ambiante (GTAO)"
        checked={extras.ao}
        onChange={on => {
          setExtras(x => ({ ...x, ao: on }));
          passes()?.setAo(on);
        }}
      />
      <Switch
        label="Profondeur de champ"
        checked={extras.dof}
        onChange={on => {
          setExtras(x => ({ ...x, dof: on }));
          passes()?.setDof(on);
        }}
      />
    </Stack>
  );
}

interface ChecksProps {
  engine: () => BookEngine | null;
  pane: () => PresetPane | null;
  say: (m: LabMessage) => void;
}

export function LabChecks({ engine, pane, say }: ChecksProps) {
  const copy = (value: unknown, what: string) =>
    void navigator.clipboard
      .writeText(JSON.stringify(value, null, 2))
      .then(() => say({ tone: 'ok', text: `${what} copié.` }))
      .catch(() => say({ tone: 'alert', text: 'Copie refusée par le navigateur.' }));

  const curve = () => {
    const e = engine();
    const r = e ? curlEquivalence(e.stage.renderer) : null;
    if (r)
      say({
        tone: r.maxError < 1e-3 ? 'ok' : 'alert',
        text: `Courbure GLSL ↔ TS : écart max ${r.maxError.toExponential(2)} cm (${r.folds} plis × ${r.points} points).`,
      });
  };

  const gutter = () => {
    const e = engine();
    const r = e ? gutterEquivalence(e.stage.renderer) : null;
    if (r)
      say({
        tone: r.maxError < 1e-3 ? 'ok' : 'alert',
        text: `Gouttière GLSL ↔ TS : écart max ${r.maxError.toExponential(2)} cm (${r.shapes} formes × ${r.points} points).`,
      });
  };

  const colours = () => {
    const e = engine();
    if (e)
      void colourFidelity(e).then(r =>
        say({
          tone: r.mean <= FIDELITY_MAX_MEAN ? 'ok' : 'alert',
          text: `Couleurs connues (dernière page du livre d’exemple) : ΔE2000 moyen ${r.mean.toFixed(2)}, max ${r.max.toFixed(2)} (seuil ${FIDELITY_MAX_MEAN}).`,
        }),
      );
  };

  return (
    <Stack dir="row" gap={3} wrap>
      <Button size="sm" variant="ghost" onClick={curve}>
        Vérifier la courbure
      </Button>
      <Button size="sm" variant="ghost" onClick={gutter}>
        Vérifier la gouttière
      </Button>
      <Button size="sm" variant="ghost" onClick={colours}>
        Mesurer les couleurs
      </Button>
      <Button size="sm" variant="ghost" onClick={() => copy(pane()?.current(), 'Préréglage')}>
        Copier le JSON
      </Button>
      <Button size="sm" variant="ghost" onClick={() => copy(overrides(pane()?.current() ?? {}), 'Surcharge')}>
        Copier la surcharge
      </Button>
      <Button size="sm" variant="ghost" onClick={() => pane()?.reset(DEFAULT_PRESET)}>
        Réinitialiser
      </Button>
    </Stack>
  );
}
