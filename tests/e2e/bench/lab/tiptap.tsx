// The page of bench/book-tiptap.mjs: the Texte riche editor (DocEditor, TEXT_PROFILE) inside a container scaled by CSS
// `transform: scale(k)` (`?scale=`), as the book's reading view will scale a page to the screen; its room is a fake
// one (three members to « @ »-mention). The stage is 780 × 600 px whatever the scale: the editor's own size is the
// stage's divided by the scale.
import { createRoot } from 'react-dom/client';
import type { RichDoc } from '@slopesque/shared';
import '../../../../apps/web/src/app/styles';
import { DocEditor } from '../../../../apps/web/src/features/richtext/editor';
import { TEXT_PROFILE } from '../../../../apps/web/src/features/richtext/editor/profile';
import type { EditorRoom } from '../../../../apps/web/src/features/richtext/editor/room';
import './lab.css';

const scale = Number(new URLSearchParams(location.search).get('scale') ?? 1);
const para = (text: string) => ({
  type: 'paragraph' as const,
  attrs: { align: null },
  content: [{ type: 'text' as const, text, marks: [] }],
});
const doc: RichDoc = {
  v: 1,
  title: 'La traversée du marais',
  content: [
    para('Il était une fois, au bord du marais, une grenouille très polie qui rêvait de traverser la forêt.'),
    para('Elle emporta trois choses dans son sac, et rien de plus.'),
    para('La brume montait des roseaux, épaisse, tiède, pleine de petites voix.'),
  ],
};
let draft = { doc, pictures: {} };
const NAMES = ['Léa', 'Marc', 'Inès'];
const room: EditorRoom = {
  emoji: [],
  stickers: [],
  online: true,
  mentions: q =>
    NAMES.filter(n => n.toLowerCase().startsWith(q.toLowerCase())).map((n, i) => ({
      code: n,
      who: { id: `m${i}`, hue: i * 100, photo: null },
    })),
  upload: () => Promise.resolve({ ok: false, error: 'non' }),
  fail: () => {},
};

createRoot(document.getElementById('root')!).render(
  <div id="stage" style={{ width: 780, height: 600, overflow: 'hidden', position: 'relative' }}>
    <div
      id="scaled"
      style={{ width: 780 / scale, height: 600 / scale, transform: `scale(${scale})`, transformOrigin: '0 0' }}
    >
      <DocEditor
        profile={TEXT_PROFILE}
        draft={{
          get: () => draft,
          set: d => (draft = d),
        }}
        room={room}
        action={{ editing: false, block: null, busy: false, run: () => {} }}
      />
    </div>
  </div>,
);
