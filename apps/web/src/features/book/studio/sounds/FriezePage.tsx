// A page of the frieze (openspec add-book-app, book-app « Poser les sons sur les pages »; spec F-173, F-175): its
// thumbnail — a click opens the page, or, a sound chosen, puts it there —, its ambience track (the sound heard there
// in its colour, « Silence » hatched, nothing yet in grey, in dashes when the right page of its spread wins in
// landscape; a flag where a cue starts it) and its effect's dot, then its number. A mark is a control: carried to
// another page, ← → move it by one page, Suppr takes it off, so does its ✕ (shown when it is chosen, or under the
// mouse) and its menu (right click, long press, Shift+F10).
import type { FriezePage as Page, SoundTrack } from '@slopesque/book';
import type { KeyboardEvent } from 'react';
import { ContextMenu, Icon, MenuItem, Pressable, cls, cssVars } from '../../../../design';
import type { SoundDrag } from './drag';

export interface MarkInfo {
  track: SoundTrack;
  /** Its name (« Forêt », « Silence ») and colour (none: « Silence »). */
  name: string;
  colour: string | null;
}

export interface FriezePageProps {
  page: Page;
  label: string;
  thumb: string | null;
  current: boolean;
  /** What a click on the thumbnail puts here (null: it opens the page). */
  armed: string | null;
  /** The track that lights up while something is carried over this page. */
  over: SoundTrack | null;
  /** The mark chosen (its ✕ shown), as `track` when it is this page's. */
  chosen: SoundTrack | null;
  drag: SoundDrag;
  writable: boolean;
  /** What the page's marks are (null: none on that track), and the colour of the ambience heard. */
  marks: { ambiance: MarkInfo | null; effect: MarkInfo | null };
  heard: { name: string; colour: string } | null;
  onThumb(): void;
  onChoose(track: SoundTrack | null): void;
  /** By one page (−1 or 1), or off. */
  onStep(track: SoundTrack, by: -1 | 1): void;
  onRemove(track: SoundTrack): void;
  onListen(): void;
}

const pageName = (label: string) => (/^\d/.test(label) ? `page ${label}` : label);

export function FriezePage(p: FriezePageProps) {
  const { page, label, marks, heard } = p;
  const where = pageName(label);
  const ambTitle = page.shadowed
    ? `${heard?.name ?? ''} — en paysage, la page de droite l’emporte`
    : page.silence
      ? 'Silence'
      : (heard?.name ?? 'Aucune ambiance');
  const mark = (info: MarkInfo) => {
    const label = `${info.name}, ${info.track === 'ambiance' ? 'ambiance' : 'bruitage'} sur la ${where}`;
    const key = (e: KeyboardEvent<HTMLElement>) => {
      if (!p.writable) return;
      if (e.key === 'Delete' || e.key === 'Backspace') p.onRemove(info.track);
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') p.onStep(info.track, e.key === 'ArrowLeft' ? -1 : 1);
      else return;
      e.preventDefault();
    };
    return (
      <span className={cls('mph-fz-mark-box', p.chosen === info.track && 'is-chosen')}>
        <ContextMenu
          label={label}
          disabled={!p.writable}
          items={close => (
            <>
              <MenuItem
                icon="bookOpen"
                onClick={() => {
                  close();
                  p.onListen();
                }}
              >
                Écouter depuis cette page
              </MenuItem>
              <MenuItem
                icon="close"
                danger
                keys="Suppr"
                onClick={() => {
                  close();
                  p.onRemove(info.track);
                }}
              >
                Retirer
              </MenuItem>
            </>
          )}
        >
          <Pressable
            bare
            className={cls('mph-fz-mark', `is-${info.track}`, !info.colour && 'is-silence')}
            style={info.colour ? cssVars({ 'mph-fz-colour': info.colour }) : undefined}
            aria-label={label}
            aria-pressed={p.chosen === info.track}
            data-mark={`${info.track}:${page.pageId}`}
            disabled={!p.writable}
            onClick={() => p.onChoose(p.chosen === info.track ? null : info.track)}
            onKeyDown={key}
            {...p.drag.handle({ kind: 'move', track: info.track, from: page.pageId })}
          >
            {info.track === 'ambiance' && <Icon name={info.colour ? 'flag' : 'volumeOff'} size={10} />}
          </Pressable>
        </ContextMenu>
        {p.writable && (
          <Pressable
            bare
            className="mph-fz-remove"
            aria-label={`Retirer ${info.name} de la ${where}`}
            onClick={() => p.onRemove(info.track)}
          >
            <Icon name="close" size={10} />
          </Pressable>
        )}
      </span>
    );
  };
  return (
    <div
      className={cls('mph-fz-page', p.current && 'is-current', p.armed && 'is-armed')}
      data-frieze-page={page.pageId}
      data-slot={page.slot}
    >
      <Pressable
        bare
        className="mph-fz-thumb"
        aria-label={p.armed ? `Poser sur la ${where}` : `Ouvrir la ${where}`}
        aria-current={p.current ? 'page' : undefined}
        onClick={p.onThumb}
      >
        {p.thumb ? <img src={p.thumb} alt="" loading="lazy" draggable={false} /> : <span className="mph-fz-blank" />}
      </Pressable>
      <span
        className={cls(
          'mph-fz-amb',
          page.silence && 'is-silence',
          !heard && !page.silence && 'is-none',
          page.shadowed && 'is-shadowed',
          page.starts && 'is-start',
          p.over === 'ambiance' && 'is-over',
        )}
        style={heard ? cssVars({ 'mph-fz-colour': heard.colour }) : undefined}
        title={ambTitle}
      >
        {marks.ambiance && mark(marks.ambiance)}
      </span>
      <span className={cls('mph-fz-fx', p.over === 'effect' && 'is-over')}>{marks.effect && mark(marks.effect)}</span>
      <span className="mph-fz-label">{label}</span>
    </div>
  );
}
