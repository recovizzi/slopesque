// Test helpers of the project editor (ProjectEditor's tests): a stand-in for the editor with its real contract — its
// handle, the host's slots, a button per action (« change », « Ctrl+S », « Fermer ») —, given to `vi.mock('../editor',
// …)` with the test's spies, and a store that says it is on the device.
import { useImperativeHandle } from 'react';
import { emptyDocument, FULL_PROFILE, projectSnapshot } from '@slopesque/draw';
import { Button } from '../../../../design';
import type { DrawEditorHandle, DrawEditorProps } from '../../editor';
import type { ProjectStore } from '../storage';

/** The editor module as the tests see it: `drawn` called at each render, `still` the handle's still render. */
export function standInEditor(drawn: () => void, still: DrawEditorHandle['still']) {
  return {
    DrawEditor(p: DrawEditorProps) {
      drawn();
      useImperativeHandle(p.handle, () => ({
        document: () => p.document,
        info: () => ({ vectorOnly: true, svgBlockers: [], frames: 1, frame: null, width: 1, height: 1, layers: 0 }),
        still,
        animation: () => Promise.reject(new Error('still')),
        animationWeight: () => Promise.resolve(0),
        svg: () => Promise.resolve(null),
        selection: () => [],
        select: () => {},
        apply: () => false,
        write: () => false,
      }));
      const next = emptyDocument({ format: 'emoji', background: null, animated: false }, FULL_PROFILE);
      return (
        <div>
          <div data-testid="title">{p.title}</div>
          <div data-testid="past">{p.past?.length ?? 0}</div>
          <div data-testid="insert">
            {p.profile.tools.includes('insert') ? (p.insert?.kinds.join(', ') ?? 'image') : 'none'}
          </div>
          {p.send}
          <Button onClick={() => p.onChange(next, new Map(), [...(p.past ?? []), projectSnapshot(p.document)])}>
            change
          </Button>
          <Button onClick={p.onSaveShortcut}>Ctrl+S</Button>
          <Button onClick={p.onClose}>Fermer</Button>
        </div>
      );
    },
  };
}

/** The projects of `m` as if on the device (the title says « Enregistré »). */
export const onDevice = (m: ProjectStore): ProjectStore => ({
  kind: 'device',
  list: () => m.list(),
  create: p => m.create(p),
  open: id => m.open(id),
  save: (...a) => m.save(...a),
  preview: (...a) => m.preview(...a),
  rename: (id, name) => m.rename(id, name),
  duplicate: (id, name) => m.duplicate(id, name),
  remove: id => m.remove(id),
  sweep: now => m.sweep(now),
  close: () => {},
});
