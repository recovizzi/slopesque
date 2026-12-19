// The page's sounds in the Page tab (openspec add-book-app, book-app « Poser les sons sur les pages »; spec F-172,
// F-175, F-178): its two slots — Ambiance (an ambience of the book, or « Silence ») and Bruitage —, what is heard on
// it (« On entend : Forêt (depuis la page 2) »), and « Écouter depuis cette page », the preview on its spread.
import { clearMark, markOf, putMark, SILENCE, type SoundTrack } from '@slopesque/book';
import { Button, DrawerHeading, Field, Icon, Note, Select } from '../../../../design';
import type { Live } from '../../session/live';
import { indexOf, useStudio } from '../../session/state';
import { editPlan, heardLine } from './model';

export interface PageSoundsProps {
  live: Live;
  onPreview(pageId: string): void;
}

const NONE = '';

export function PageSounds({ live, onPreview }: PageSoundsProps) {
  const book = useStudio(s => s.book);
  const id = useStudio(s => s.current);
  const writable = useStudio(s => s.writable);
  const index = indexOf(book, id);
  if (index < 0) return null;
  const plan = book.sound;
  const of = (kind: SoundTrack) => plan.sounds.filter(s => s.kind === kind).map(s => ({ value: s.id, label: s.name }));
  const set = (track: SoundTrack) => (value: string) =>
    editPlan(live, p => (value === NONE ? clearMark(p, id, track) : putMark(p, id, value)));
  return (
    <section className="mph-page-sounds" aria-label="Sons de la page">
      <DrawerHeading>Sons de la page</DrawerHeading>
      <div className="mph-page-sounds-slots">
        <Field label="Ambiance">
          <Select
            value={markOf(plan, id, 'ambiance') ?? NONE}
            disabled={!writable}
            onChange={set('ambiance')}
            options={[{ value: NONE, label: '—' }, ...of('ambiance'), { value: SILENCE, label: 'Silence' }]}
          />
        </Field>
        <Field label="Bruitage">
          <Select
            value={markOf(plan, id, 'effect') ?? NONE}
            disabled={!writable}
            onChange={set('effect')}
            options={[{ value: NONE, label: '—' }, ...of('effect')]}
          />
        </Field>
      </div>
      <Note>
        <Icon name="volume" size={13} /> {heardLine(book, index)}
      </Note>
      <Button variant="ghost" size="sm" icon="bookOpen" onClick={() => onPreview(id)}>
        Écouter depuis cette page
      </Button>
    </section>
  );
}
