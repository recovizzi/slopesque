// « Terminer » (openspec add-book-app, book-export, book-publish; spec § 3.12, F-130…F-137): a window in two steps,
// « 1 · Présentation » (how the finished book is shown, with its live preview) and « 2 · Sorties » (the five outputs);
// over the whole pane under 600 px. It gives its outputs what they read (context.ts): the open book's session (its
// state provided here: the window needs no studio around it), store and render pipeline, the pending changes written
// before a file is made, the file saved by its hidden link, the version kept after each output (its failure said).
import { useRef, useState } from 'react';
import { Button, Modal, ModalButtons, Tabs } from '../../../design';
import { useStore } from '../../../app/store';
import { EXT_VERSION } from '../../../app/version';
import { saveAs } from '../../../lib/save-file';
import type { BookRenders } from '../render';
import type { BookStore } from '../storage';
import type { BookAssets } from '../session/assets';
import { StudioProvider, useStudio } from '../session/state';
import type { Session } from '../session/types';
import { Finishing, versionNotKept, type FinishContext } from './context';
import { Outputs, type OutputId } from './Outputs';
import { Presentation } from './Presentation';

export interface FinishProps {
  session: Session;
  /** The pages' thumbnails (the live preview's first look). */
  thumbs?: ReadonlyMap<string, Blob>;
  store: BookStore;
  assets: BookAssets;
  renders: BookRenders;
  writable: boolean;
  /** The output open first (none: the presentation). */
  output?: OutputId;
  onClose(): void;
  /** A page to go to, its layer chosen (the print report): the window closes. */
  onPage(pageId: string, layerId: string | null): void;
}

/** Said when the book's pending changes could not be written before an output. */
export const NOT_SAVED = 'Le livre ne s’est pas enregistré : réessaie avant de le fabriquer.';

const NO_THUMBS: ReadonlyMap<string, Blob> = new Map();

export function Finish(p: FinishProps) {
  return (
    <StudioProvider value={p.session.s}>
      <FinishWindow {...p} />
    </StudioProvider>
  );
}

function FinishWindow({ session, thumbs, store, assets, renders, writable, output, onClose, onPage }: FinishProps) {
  const title = useStudio(s => s.book.title);
  const [step, setStep] = useState<'1' | '2'>(output ? '2' : '1');
  const [open, setOpen] = useState<OutputId | null>(output ?? null);
  const link = useRef<HTMLAnchorElement>(null);
  // the outputs, once shown, stay mounted behind the presentation: what they make goes on
  const [outputsSeen, setOutputsSeen] = useState(step === '2');
  if (step === '2' && !outputsSeen) setOutputsSeen(true);

  const ready = async () => {
    if (writable && !(await session.saver.flush())) throw new Error(NOT_SAVED);
  };
  const ctx: FinishContext = {
    session,
    thumbs: thumbs ?? NO_THUMBS,
    store,
    assets,
    renders,
    writable,
    output: o => ({
      renders,
      sound: assetId => store.asset(session.s.getState().book.id, assetId),
      extensionVersion: EXT_VERSION,
      now: new Date(),
      ...(o.progress && { progress: o.progress }),
      ...(o.signal && { signal: o.signal }),
    }),
    ready,
    save: file => {
      if (link.current) saveAs(link.current, file.blob, file.name);
    },
    amend: async patch => {
      if (!writable) return;
      await ready();
      const book = { ...session.s.getState().book, ...patch };
      await store.writeBook(book.id, book);
      const now = session.s.getState();
      now.set({ book: { ...now.book, ...patch } });
    },
    keepVersion: async (name, origin) => {
      if (!writable) return;
      await store
        .saveVersion(session.s.getState().book.id, { name, origin })
        .catch(() => useStore.getState().fail(versionNotKept(name)));
    },
    openPage: onPage,
  };

  return (
    <Finishing value={ctx}>
      <Modal title={`Terminer « ${title} »`} onClose={onClose} size="lg" closeButton className="mph-finish">
        <Tabs
          variant="pills"
          value={step}
          onChange={setStep}
          tabs={[
            { id: '1', label: '1 · Présentation' },
            { id: '2', label: '2 · Sorties' },
          ]}
        />
        {step === '1' && <Presentation />}
        {outputsSeen && <Outputs open={open} onOpen={setOpen} hidden={step !== '2'} />}
        {step === '1' && (
          <ModalButtons>
            <Button variant="ghost" onClick={onClose}>
              Fermer
            </Button>
            <Button onClick={() => setStep('2')}>Suivant</Button>
          </ModalButtons>
        )}
        {/* the files saved by the browser (lib/save-file.ts) */}
        <a ref={link} hidden aria-hidden="true" />
      </Modal>
    </Finishing>
  );
}
