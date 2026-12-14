// The « ⋯ » of a layer (spec « Calques », « Mixer, combiner, pixelliser »): on the chosen
// layers when its row is one of several chosen, else on its layer. Its name, then titled sections (MenuSection; one
// with no entry is not shown) — « Édition »: Copier, Coller (layers/clipboard.ts; greyed without a copy), Dupliquer,
// Renommer; « Animation »: the compositions' entries (levels/CompMenuItems.tsx: « Ouvrir la composition », « Figer en
// images » / « Animer ce calque », « Animer ensemble »), « Faire évoluer » (motion/EvolveItem.tsx), « Déplacer toute
// l'évolution » (motion/WholeMotionItem.tsx), « Supprimer l'étape » and « Retirer l'évolution »
// (motion/MotionMenuItems.tsx), in an animated
// project the frames' entries (anim/LayerFrameItems.tsx: « Visible sur les images 8 → 20 », « Mixer dans
// l'animation »: one layer drawn into the animated layer's frames); « Lecture » (a composition: « En boucle | Une
// fois », one choice); « Calque »: « Mixer en un vecteur / une image / une animation… » (Ctrl+E: the chosen layers
// made one, its tooltip saying so), the « Combiner » row (union, soustraction, intersection, exclusion),
// « Pixelliser », « Bloquer / Débloquer les proportions » (a picture), Monter, Descendre, Supprimer — each entry as the
// profile and the chosen layers allow (layers/model.ts: `layerMenu`), a disabled one saying why in its tooltip. The
// same for every kind of layer and for several. After « Édition », the host's own entries (DrawEditorProps.layerMenu:
// its sections, a book's « Livre »), the menu closed when one acts. It opens beside the panel (over it in a drawer), its first entry
// focused, its sections scrolling under its name when the editor is too low for them (a ScrollArea); an entry closes it as it acts (a choice of « Lecture » leaves it open).
import type { BooleanOp, Id } from '@slopesque/draw';
import { IconButton, Menu, MenuItem, MenuSection, ScrollArea, type IconName } from '../../../../design';
import { LayerFrameItems } from '../anim/LayerFrameItems';
import { CompMenuItems, CompPlayback } from '../levels/CompMenuItems';
import { EvolveItem } from '../motion/EvolveItem';
import { WholeMotionItem } from '../motion/WholeMotionItem';
import { MotionMenuItems } from '../motion/MotionMenuItems';
import { useLevelDoc, useFrameDoc, useEditor, useEditorStore } from '../store/context';
import { duplicateChosen, lockRatio, removeChosen, startRenaming, stepChosen } from './actions';
import { copyLayers, pasteCopied } from './clipboard';
import { mixLayers, pixeliseLayer } from './mix';
import { layerMenu } from './model';

const COMBINE: readonly { op: BooleanOp; icon: IconName; label: string }[] = [
  { op: 'union', icon: 'union', label: 'Unir' },
  { op: 'subtract', icon: 'subtract', label: 'Soustraire (le haut retire au bas)' },
  { op: 'intersect', icon: 'intersect', label: 'Intersection' },
  { op: 'exclude', icon: 'exclude', label: 'Exclure' },
];

export function LayerMenu({ row }: { row: Id }) {
  const store = useEditorStore();
  const doc = useFrameDoc();
  const level = useLevelDoc();
  const selection = useEditor(s => s.selection);
  const profile = useEditor(s => s.profile);
  const copied = useEditor(s => s.copied !== null);
  const hostItems = useEditor(s => s.host.layerMenu);
  const m = layerMenu(doc, selection, row, profile, level);

  const close = () => store.getState().set({ layerMenu: null });
  const go = (f: () => unknown) => () => {
    close();
    void f();
  };
  const tip = (reason: string | null) => reason ?? undefined;

  return (
    <div className="draw-layer-menu">
      <Menu side="free" tone="glass" autoFocus label={`Calque ${m.head}`} className="draw-layer-menu-box">
        <p className="draw-layer-menu-head">{m.head}</p>
        <ScrollArea viewClassName="draw-layer-menu-items">
          <MenuSection title="Édition">
            <MenuItem icon="copy" keys="Ctrl+C" onClick={go(() => copyLayers(store, m.ids))}>
              Copier
            </MenuItem>
            <MenuItem
              icon="plus"
              keys="Ctrl+V"
              disabled={!copied}
              tip={copied ? undefined : 'Aucun calque copié'}
              onClick={go(() => pasteCopied(store))}
            >
              Coller
            </MenuItem>
            <MenuItem icon="copy" keys="Ctrl+D" onClick={go(() => duplicateChosen(store, m.ids))}>
              Dupliquer
            </MenuItem>
            {m.rename && (
              <MenuItem icon="pencil" keys="F2" onClick={() => startRenaming(store, row)}>
                Renommer
              </MenuItem>
            )}
          </MenuSection>
          {hostItems && (
            <div
              className="draw-layer-menu-host"
              onClick={e => {
                if (e.target instanceof Element && e.target.closest('[role="menuitem"]')) close();
              }}
            >
              {hostItems(m.ids)}
            </div>
          )}
          <MenuSection title="Animation">
            <CompMenuItems ids={m.ids} onDone={close} />
            <EvolveItem ids={m.ids} onDone={close} />
            <WholeMotionItem ids={m.ids} onDone={close} />
            <MotionMenuItems ids={m.ids} onDone={close} />
            <LayerFrameItems ids={m.ids} onDone={close} />
          </MenuSection>
          <CompPlayback ids={m.ids} />
          <MenuSection title="Calque">
            {m.mix && (
              <MenuItem
                icon="mix"
                keys="Ctrl+E"
                disabled={!!m.mix.reason}
                tip={m.mix.tip}
                onClick={go(() => mixLayers(store, m.ids))}
              >
                {m.mix.label}
              </MenuItem>
            )}
            {m.combine && (
              <div className="draw-combine" role="group" aria-label="Combiner">
                <span data-tip={tip(m.combine.reason)}>Combiner</span>
                {COMBINE.map(c => (
                  <IconButton
                    key={c.op}
                    size="sm"
                    icon={c.icon}
                    label={c.label}
                    tip
                    role="menuitem"
                    disabled={!!m.combine?.reason}
                    onClick={go(() => mixLayers(store, m.ids, c.op))}
                  />
                ))}
              </div>
            )}
            {m.pixelise && (
              <MenuItem
                icon="pixelate"
                disabled={!!m.pixelise.reason}
                tip={tip(m.pixelise.reason)}
                onClick={go(() => pixeliseLayer(store, row))}
              >
                Pixelliser
              </MenuItem>
            )}
            {m.ratio && (
              <MenuItem
                icon={m.ratio.locked ? 'ratioFree' : 'ratioLock'}
                onClick={go(() => lockRatio(store, row, !m.ratio?.locked))}
              >
                {m.ratio.locked ? 'Débloquer les proportions' : 'Bloquer les proportions'}
              </MenuItem>
            )}
            <MenuItem icon="layerUp" keys="Alt+↑" disabled={!m.raise} onClick={go(() => stepChosen(store, m.ids, 1))}>
              Monter
            </MenuItem>
            <MenuItem
              icon="layerDown"
              keys="Alt+↓"
              disabled={!m.lower}
              onClick={go(() => stepChosen(store, m.ids, -1))}
            >
              Descendre
            </MenuItem>
            <MenuItem icon="trash" keys="Suppr" onClick={go(() => removeChosen(store, m.ids))}>
              Supprimer
            </MenuItem>
          </MenuSection>
        </ScrollArea>
      </Menu>
    </div>
  );
}
