// L'Évolution (spec « Aide », design.md § 17): Faire évoluer, Début et Fin, the banner (Précédent / Suivant, the long
// press), the six eases and their curves (one for the whole evolution), « Enchaîner », the sense and the turns, a step
// put by an edit between two, the text's modes, the scope « Toutes », an evolving layer mixed (« Mixer »: kept frame by
// frame; « Mixer dans l'animation »: every frame of it). Only with a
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
        <b>étapes</b> : le <b>Début</b> et la <b>Fin</b>, où l’éditeur saute. La fenêtre « Ajouter des images » (« Faire
        évoluer » quand elle n’ajoute aucune image) demande chaque fois la <b>durée</b> et le nombre d’images par
        seconde (10, 15 ou 25) : l’évolution part de l’image courante, reprend les images qui suivent (elles gardent
        leur durée) et n’en ajoute à la fin de la frise, à ce rythme, que s’il en manque ; « Garder ces images »
        s’arrête à la fin de la frise ; un dessin fixe devient une animation de cette durée. Elle s’ouvre sur la
        dernière durée et le dernier rythme choisis ; un clic sur l’unité (« s ») dit la durée en images, la valeur
        convertie, pour régler une évolution courte image par image. Avec une sélection de la frise, l’évolution va de
        sa première image à sa dernière, sans fenêtre (moins de 3 images : la même fenêtre en insère après le Début).
        Sur la Fin, déplace, agrandis, tourne, recolore : les images entre les deux sont <b>calculées</b>. Plusieurs
        calques choisis évoluent ensemble, s’ils le peuvent chacun : même Début, même Fin, et sur la Fin, ce que tu leur
        fais change la Fin de chacun.
      </p>
      <TrajectoryExample />
      <p>
        Le <b>bandeau</b> au-dessus du dessin montre les étapes (« ◆ Début | Fin ◆ ») : un clic y va. Avec plus de deux
        étapes, deux boutons : <b>‹ Précédent</b> et <b>Suivant ›</b> vont à l’étape d’avant ou d’après (« ◆ Début » et
        « Fin ◆ » quand c’est le bout) ; entre eux, le nom de l’étape (« 2 », « Étape 2/5 ») quand le bandeau a la place
        de le montrer sur une ligne ; un <b>appui long</b> (2 secondes) ou <b>Maj + Entrée</b> va directement au Début
        ou à la Fin. Sur une étape, le dessin montre la trajectoire, l’autre étape en transparence et le bord du dessin.
        Les <b>◆</b> sont aussi sur la barre de plage du calque : on les glisse vers une autre image (le Début ou la Fin
        glissé plus loin allonge la plage du calque), un clic sur celle de l’image courante ouvre ses options.{' '}
        <b>Enchaîner</b> ajoute un passage après la Fin : on choisit sa longueur en images (celle du passage d’avant au
        départ) ou en secondes, à la fréquence de l’évolution, rappelée, la frise s’allonge s’il le faut, la Fin devient
        « 2 » et la nouvelle Fin part du même état.
      </p>
      <p>
        Le « ⋯ » d’un calque qui évolue (et le menu d’un ◆) a, dans <b>Animation</b>, <b>Déplacer toute l’évolution</b>{' '}
        (le geste suivant déplace, agrandit ou tourne toutes les étapes ensemble), <b>Supprimer l’étape</b> (celle de
        l’image courante : le passage d’avant va jusqu’à l’étape suivante ; deux étapes au moins) et{' '}
        <b>Retirer l’évolution</b> (le calque garde l’état de l’image courante sur toutes les images que l’évolution
        couvrait, comme le ✕ du bandeau ; plusieurs calques choisis : tous, en un seul pas).
      </p>
      <p>
        L’<b>amorti</b> (« Douce ▾ ») règle l’allure de <b>toute l’évolution</b>, du Début à la Fin, chacun avec sa
        petite courbe : les étapes du milieu ne la coupent pas (poser une étape sans rien changer ne change aucune image
        ; pour deux allures, deux calques) ; celui choisi sert à l’évolution suivante.
      </p>
      <EasesExample />
      <p>
        <b>Sens</b> : horaire ou antihoraire, et des <b>tours</b> en plus (0 à 20) : le sens choisi est celui qu’on
        voit, jamais un raccourci. Tourner le calque sur une étape ajoute son angle, plusieurs tours compris. Sur la
        toile, un arc le montre, avec ses mots (« 1 tour + 90° »).
      </p>
      <SpinExample />
      <p>
        <b>Entre deux étapes</b>, déplacer, agrandir, tourner ou recolorer le calque <b>pose une étape</b> sur cette
        image, là où tu le laisses : les autres étapes ne bougent pas. Avant le Début ou après la Fin, l’étape posée
        devient le nouveau Début ou la nouvelle Fin. 8 étapes au plus. Plusieurs calques choisis : chacun a son étape.
        Pour décaler <b>toute l’évolution</b> d’un geste, sans poser d’étape : l’entrée du « ⋯ » dite plus haut (la
        barre d’options dit « Toute l’évolution » jusqu’à la fin du geste ; ✕ ou Échap l’annule). Ce qui n’évolue pas
        (masque, effets, nom…) se modifie partout. Avec la portée <b>Toutes</b>, une modification va à toute
        l’évolution, sur une étape comme entre deux.
      </p>
      <p>
        Un <b>texte</b> choisit seul son mode (« Texte : Automatique (Compteur) ▾ ») : <b>Compteur</b> quand seuls des
        nombres changent, <b>Machine à écrire</b> quand les deux textes commencent pareil ou que l’un est vide,{' '}
        <b>Fondu</b> sinon ; <b>Brouillage</b> au choix. Dans un panneau étroit, ce choix est dans le menu « ▾ » du
        bandeau, section « Texte ». Deux formes trop différentes passent en fondu, le bandeau le dit.
      </p>
      <p>
        Un texte <b>centré</b> ou <b>aligné à droite</b> en « Machine à écrire » peut sauter d’un coup à la première
        image après le Début : la frappe est placée comme le texte entier. Un « Fondu » ou un « Brouillage » tenu par
        une seule étape (étape posée en plein passage, « Retirer l’évolution ») montre le texte le plus visible, opaque.
      </p>
      <p>
        <b>Mixer</b> (Ctrl+E) un calque qui évolue avec d’autres calques en fait un calque animé qui garde{' '}
        <b>toute l’évolution</b>, figée image par image : elle ne se modifie plus comme une évolution.{' '}
        <b>Mixer dans l’animation</b> le dessine, dans son état de chaque image, sur toutes les images de son évolution.
      </p>
      <Note>Supprimer, inverser ou faire un aller-retour sur des images emmène les étapes avec elles : 8 au plus.</Note>
      <Note>
        « Inverser » échange <b>Accélère</b> et <b>Ralentit</b> ; <b>Rebond</b> et <b>D’un coup</b> restent tels quels,
        donc l’évolution n’est pas exactement jouée à l’envers avec eux. « Animer ce calque » sur une plage qui coupe
        l’évolution, avec « Douce », peut faire bouger légèrement les images du milieu ; « Régulière » reste exacte.
      </Note>
    </>
  ),
};
