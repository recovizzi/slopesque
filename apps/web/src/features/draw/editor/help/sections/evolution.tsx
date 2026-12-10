// L'Évolution (spec « Aide », design.md § 17): Faire évoluer, Début et Fin, the banner, the six eases and their curves,
// « Enchaîner », the sense and the turns, what can be done between two steps, the text's modes, the scope « Toutes ». Only with a
// profile that has evolutions.
import { Note } from '../../../../../design';
import { EasesExample, SpinExample, TrajectoryExample } from '../motion-figures';
import type { HelpSection } from '../types';

export const EVOLUTION_HELP: HelpSection = {
  id: 'evolution',
  title: 'L’évolution',
  when: p => !!p.animation?.evolution,
  body: () => (
    <>
      <p>
        <b>Faire évoluer</b> (le « ⋯ » d’un calque, ou le bouton de la barre de Sélection) donne au calque deux{' '}
        <b>étapes</b> : le <b>Début</b>, l’image courante (ou la première de la sélection de la frise), et la <b>Fin</b>
        , la dernière de la sélection, où l’éditeur saute. Sur la Fin, déplace, agrandis, tourne, recolore : les images
        entre les deux sont <b>calculées</b>. Un dessin fixe devient d’abord une animation d’une seconde, dix images.
        Sans sélection, près de la fin de la frise (juste après une autre évolution), l’évolution reprend les images qui
        existent : toute la plage du calque, sinon toute la frise. Si l’évolution couvrirait encore moins de 3 images, «
        Ajouter des images » en propose (10, 15 ou 25 par seconde). Un clic sur l’unité de la durée (« s ») la dit en
        images, la valeur convertie, pour régler une évolution courte image par image. Un seul calque à la fois.
      </p>
      <TrajectoryExample />
      <p>
        Le <b>bandeau</b> au-dessus du dessin montre les étapes (« ◆ Début », « 2 », « Fin ◆ ») : un clic y va. Sur une
        étape, le dessin montre la trajectoire, l’autre étape en transparence et le bord du dessin. Les <b>◆</b> sont
        aussi sur la barre de plage du calque : on les glisse vers une autre image, un clic sur celle de l’image
        courante ouvre ses options. <b>Enchaîner</b> ajoute un passage après la Fin : on choisit sa longueur en images
        (celle du passage d’avant au départ) ou en secondes, à la fréquence de l’évolution, rappelée, la frise s’allonge
        s’il le faut, la Fin devient « 2 » et la nouvelle Fin part du même état. ✕ supprime l’évolution, le calque garde
        l’état de l’image courante.
      </p>
      <p>
        L’<b>amorti</b> (« Douce ▾ ») règle l’allure du passage d’une étape à la suivante, chacun avec sa petite courbe
        ; celui choisi sert à l’évolution suivante.
      </p>
      <EasesExample />
      <p>
        <b>Sens</b> : horaire ou antihoraire, et des <b>tours</b> en plus (0 à 20) : le sens choisi est celui qu’on
        voit, jamais un raccourci. Tourner le calque sur une étape ajoute son angle, plusieurs tours compris. Sur la
        toile, un arc le montre, avec ses mots (« 1 tour + 90° »).
      </p>
      <SpinExample />
      <p>
        <b>Entre deux étapes</b>, déplacer, agrandir ou tourner décale <b>tout le mouvement</b>, sans saut. Toute autre
        modification de ce qui évolue y est refusée : une pastille « Image intermédiaire — modifiez le Début ou la Fin »
        mène à l’étape d’avant ou à celle d’après. Ce qui n’évolue pas (masque, effets, nom…) se modifie partout. Avec
        la portée <b>Toutes</b>, une modification sur une étape va à toutes les étapes.
      </p>
      <p>
        Un <b>texte</b> choisit seul son mode (« Texte : Automatique (Compteur) ▾ ») : <b>Compteur</b> quand seuls des
        nombres changent, <b>Machine à écrire</b> quand les deux textes commencent pareil ou que l’un est vide,{' '}
        <b>Fondu</b> sinon ; <b>Brouillage</b> au choix. Deux formes trop différentes passent en fondu, le bandeau le
        dit.
      </p>
      <Note>Supprimer, inverser ou faire un aller-retour sur des images emmène les étapes avec elles : 8 au plus.</Note>
    </>
  ),
};
