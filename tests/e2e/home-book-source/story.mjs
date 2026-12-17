// The home book's words (its text as written for the change add-book-app is the reference: a line break to fit the
// zone is free, a change of meaning is not): each page's main text as a document of the Texte riche's « livre »
// dialect, centred, in the book's own look (its font, its size in points), and the covers' words.
import { bookDoc } from '@slopesque/shared';
import { C } from './geo.mjs';

const style = (o = {}) => ({ type: 'textStyle', attrs: { color: o.color ?? null, font: null, size: o.size ?? null } });
/** A run of text; `o`: bold, italic, color (`#rrggbb`), size (points). */
export const run = (text, o = {}) => ({
  type: 'text',
  text,
  marks: [
    ...(o.bold ? [{ type: 'bold' }] : []),
    ...(o.italic ? [{ type: 'italic' }] : []),
    ...(o.color || o.size ? [style(o)] : []),
  ],
});
const line = (...parts) => ({
  type: 'paragraph',
  attrs: { align: 'center', leading: null },
  content: parts.map(p => (typeof p === 'string' ? run(p) : p)),
});
/** A page's text: one line of the reference a paragraph; `color` for all of it (a dark page). */
const doc = (lines, color = null) =>
  bookDoc.parse({
    v: 1,
    dialect: 'book',
    content: lines.map(l =>
      line(...(Array.isArray(l) ? l : [l]).map(p => (typeof p === 'string' && color ? run(p, { color }) : p))),
    ),
  });

export const TITLE = 'Ma Petite Histoire';
export const SUBTITLE = 'Le livre qui raconte comment on fait un livre';
export const BACK = ['Dessine. Écris. Écoute.', 'Tourne les pages. Partage.', 'Et toi, quelle est ton histoire ?'];
export const DESCRIPTION =
  'Un petit livre pour découvrir comment on fait un livre : dessiner, écrire, écouter, tourner les pages et partager.';

/** The interior pages' texts, page 1 first. */
export const PAGES = [
  doc(['Il était une fois une page toute blanche.', 'Elle attendait une histoire.']),
  doc([
    'Un jour, quelqu’un prit un crayon.',
    'Il dessina un soleil. Puis une maison.',
    'Puis un chat qui dormait sur le toit.',
  ]),
  doc([
    'Chaque dessin vit sur sa feuille transparente : un calque.',
    'Le chat devant la maison ? Derrière l’arbre ?',
    'On les range comme on veut, et rien ne se mélange.',
  ]),
  doc([
    'Pour raconter, on écrit.',
    [
      'En ',
      run('gras', { bold: true }),
      ', en ',
      run('penché', { italic: true }),
      ', en ',
      run('couleur', { color: C.coral }),
      ', en ',
      run('grand', { size: 34 }),
      ' ou ',
      run('tout petit', { size: 15 }),
      '…',
    ],
    'Les mots vont à la ligne tout seuls et restent dans leur cadre.',
  ]),
  doc([
    'Une image, un sticker, un émoji :',
    'tout ce qu’on aime peut entrer dans la page.',
    'On le pose, on le tourne, on l’agrandit.',
  ]),
  doc([
    'Chut… écoute.',
    'Une page peut avoir sa musique : le vent dans la forêt, les vagues de la mer.',
    'Et même un petit bruit, juste au bon moment : toc, toc !',
  ]),
  doc(
    [
      'Quand l’histoire est prête, le livre arrive en tournoyant.',
      'Il s’ouvre, et ses pages se plient sous le doigt comme du vrai papier.',
      'Derrière lui, des étoiles brillent, ou la neige tombe doucement.',
    ],
    C.cream,
  ),
  doc([
    'Couverture rigide, comme un bel album ?',
    'Souple et agrafée, comme un cahier ?',
    'Ou dos carré collé, comme un vrai roman ?',
    'À toi de choisir.',
  ]),
  doc([
    'Pour le garder, on l’emporte :',
    'un fichier qui s’ouvre partout, même sans internet,',
    'un livre pour la liseuse,',
    'et un PDF pour l’imprimer en vrai.',
  ]),
  doc([
    'Et pour le partager ? Un clic sur « Publier ».',
    'Ton livre a son adresse à lui, pendant trente jours.',
    'Envoie le lien à ceux que tu aimes : ils le lisent, ici, comme toi.',
  ]),
];
