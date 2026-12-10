// La composition: animating a layer apart, entering and applying, its time (loop, once), nesting and limits, mixing
// and freezing (spec draw-app « Composition : … », « Aide »).
import { Note } from '../../../../../design';
import { LevelsExample } from '../figures';
import type { HelpSection } from '../types';

export const COMPOSITION_HELP: HelpSection = {
  id: 'composition',
  title: 'La composition',
  when: p => p.comp !== null && p.animation !== null,
  body: p => (
    <>
      <p>
        « ⋯ » d’un calque → <b>Animer ce calque</b> (plusieurs calques choisis : <b>Animer ensemble</b> ; Ctrl+G) : il
        part dans une <b>composition</b>, une petite animation à part, avec sa frise et ses calques, qui joue dans le
        projet. L’éditeur l’ouvre aussitôt : le reste du projet est <b>estompé</b> (« Voir le reste », dans « ⋯ Plus
        d’outils », le cache ou le remontre), un liseré entoure la planche, et en haut le <b>fil d’Ariane</b> dit où
        l’on est.
      </p>
      <LevelsExample />
      <p>
        <b>✓ Appliquer</b>, <b>Échap</b> (quand rien d’autre n’est choisi ni ouvert) ou un clic sur un niveau du fil
        remontent : rien n’est figé, la composition reste modifiable. Pour y revenir : « Ouvrir la composition », ou un{' '}
        <b>double-clic</b> sur elle (sur la toile ou sur sa ligne). Tous les outils marchent dedans.
      </p>
      <p>
        Elle joue <b>par le temps</b> : <b>En boucle</b>, elle recommence, un cran sur sa barre à chaque tour ;{' '}
        <b>Une fois</b>, sa dernière image reste ensuite (la barre est hachurée). Le menu « ⋯ » de son calque change ce
        choix, sous « Lecture ». Sa vitesse se règle dedans, sur sa frise.
      </p>
      <p>
        <b>Mixer</b> des calques dont l’un change dans le temps donne un seul calque animé, figé image par image ;{' '}
        <b>Figer en images</b> fait de même pour une composition seule, pour peindre dessus image par image. Une
        confirmation dit le nombre d’images et le poids. Une composition mixée ou figée <b>ne se rouvre plus</b> ;
        Annuler la rend.
      </p>
      {p.comp && (
        <Note>
          {p.comp.depth} niveaux de composition au plus ; {p.limits.layers} calques par niveau et {p.limits.allLayers}{' '}
          dans tout le projet.
        </Note>
      )}
    </>
  ),
};
