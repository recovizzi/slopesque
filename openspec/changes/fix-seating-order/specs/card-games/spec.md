## ADDED Requirements

### Requirement: Ordre du jeu autour de la table
Les places d'une table de cartes MUST avoir un **ordre**, celui de la table (place 1, place 2… jusqu'à la dernière),
fixe pendant toute la partie, quelle que soit la personne qui les tient :
- **Prendre une place** : un joueur MUST prendre d'abord la sienne si un robot la joue pour lui, sinon la **première
  place tenue par un robot** dans cet ordre (au Hold'em, jamais une place éliminée). Il MUST garder sa place d'une donne
  à l'autre, jusqu'à ce qu'il la quitte. Quand l'hôte change de jeu ou de nombre de places hors d'une donne, les
  joueurs assis MUST garder leur ordre, regroupés depuis la place 1 (les premiers dans cet ordre si la table a moins
  de places qu'eux), et des robots prennent les autres places. Une table de cartes MUST avoir ses places dès qu'elle
  est montrée, même quand le salon vient d'être chargé (redémarrage du serveur).
- **Le sens du jeu** : le jeu MUST passer d'une place à la **suivante** dans cet ordre (après la dernière, la place 1) ;
  « à gauche » d'une place veut dire la place suivante. Une place qui ne joue plus est sautée : sortie au Trou du cul,
  éliminée, couchée ou à tapis au Hold'em, ou qui a passé dans le pli en cours au Trou du cul.
- **Qui commence** :
  - **Trou du cul** : à la première manche (ou après un changement du nombre de places), celui qui a le 3 de trèfle ;
    ensuite le Trou du cul de la manche précédente (le rôle reste à la place, même si un autre joueur l'a prise). Un
    pli ramassé : celui qui l'a ramassé ouvre ; s'il est sorti, la place suivante encore en jeu.
  - **Tarot** : à la première donne (ou après un changement du nombre de places), la place 1 parle la première (le
    donneur est la dernière place) ; à chaque donne suivante, même quand tous ont passé, le donneur et le premier à
    parler avancent d'une place. Le premier à parler entame le premier pli, sauf un chelem annoncé (le preneur
    entame) ; le gagnant d'un pli entame le suivant.
  - **Coinche** : à la première donne d'une partie, la place 4 donne, la place 1 parle et entame ; le donneur avance
    d'une place à chaque donne, même après quatre passes. Après une coinche, les deux preneurs répondent dans l'ordre
    du jeu à partir du coincheur. Le gagnant d'un pli entame le suivant.
  - **Texas Hold'em** : le bouton de la première main est tiré au hasard parmi les places ; il avance ensuite à la
    place suivante encore en jeu à chaque main ; les blindes et la parole comme dans « Texas Hold'em » (à deux, le
    bouton est la petite blinde).
- **La table montrée** : les pastilles des autres places MUST se lire dans l'**ordre du jeu à partir de ma place** :
  de gauche à droite (puis la rangée suivante), la place qui joue **après moi** d'abord, celle qui joue **avant moi**
  en dernier ; le jeu va donc de moi à la pastille de gauche, traverse la rangée et revient à moi. Un spectateur MUST
  voir les places dans l'ordre de la table, de la place 1 à la dernière. Une pastille MUST garder sa position d'une
  donne à l'autre (seul un changement de place la déplace).

#### Scenario: Les pastilles depuis ma place
- **WHEN** au Tarot à 4, je suis à la place 3, à la première comme à la troisième donne
- **THEN** je vois, de gauche à droite, les places 4, 1 et 2 ; à la troisième donne, la place 3 (moi) parle la
  première, puis la place 4

#### Scenario: Le premier à parler avance d'une place
- **WHEN** au Tarot à 5, tous passent à la première donne, puis Léa quitte la place 1 et Malo prend la place 3
- **THEN** à la deuxième donne, la place 2 parle et entame la première, puis la place 3 (Malo), et ainsi de suite

#### Scenario: Une place prise après d'autres
- **WHEN** avant la donne, Léa est à la place 1 et Malo à la place 2 ; Léa quitte la table, puis Zoé clique
  « Prendre la place de Pépin »
- **THEN** Zoé s'assoit à la place 1 (la première tenue par un robot), Malo reste à la place 2

#### Scenario: Un salon rechargé
- **WHEN** le serveur a redémarré et le salon montre la table du Tarot avant la donne
- **THEN** « Prendre une place » assoit le joueur à la place 1 ; la table n'est pas « complète »
