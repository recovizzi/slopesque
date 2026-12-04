## ADDED Requirements

### Requirement: Prendre une place
Les places d'une table de cartes MUST avoir un **ordre**, celui de la table (place 1, place 2… jusqu'à la dernière),
fixe pendant toute la partie, quelle que soit la personne qui les tient.
- **Quelle place** : un joueur qui prend une place (« Prendre une place », avant la donne comme en cours de donne)
  MUST prendre, parmi les places tenues par un robot (au Hold'em, jamais une place éliminée) :
  1. **la sienne**, si un robot la joue pour lui pendant la manche en cours (il l'a quittée pendant cette manche et
     ses points restent les siens : « Reprendre ma place ») ;
  2. sinon une place qu'**aucun joueur n'a tenue** depuis que la table est mise, la première dans l'ordre de la
     table ;
  3. sinon (toutes les places libres ont été tenues par un joueur) la place **libérée depuis le plus longtemps**.

  La table MUST retenir, pour chaque place, le moment où un joueur l'a quittée pour la dernière fois (qu'il parte de
  lui-même ou par le vote /kick). Cette mémoire MUST repartir de zéro chaque fois que la table est **mise** : un autre
  jeu, un autre nombre de places, un salon chargé (redémarrage du serveur). Un joueur MUST garder sa place d'une
  donne à l'autre, jusqu'à ce qu'il la quitte.
- **Un autre jeu** : quand l'hôte choisit un autre jeu de cartes (une donne en cours est annulée), tous les joueurs
  assis MUST perdre leur place et redevenir spectateurs ; la table du nouveau jeu n'a que des robots et chacun la
  reprend par « Prendre une place », dans l'ordre d'arrivée (le premier prend la place 1, le suivant la place 2…) :
  les places peuvent ainsi changer d'un jeu à l'autre. Une ligne du chat MUST le dire quand quelqu'un était assis
  (« Nouveau jeu : les places sont libres, chacun reprend une place (« Prendre une place »). »). Revenir au même jeu
  (le salon passé par le Chat, puis de nouveau aux Cartes avec le même jeu) MUST ne rien changer aux places.
- **Un autre nombre de places** (le même jeu ; hors d'une donne, ou à la donne suivante) : les joueurs assis MUST
  garder leur ordre, regroupés depuis la place 1, et des robots prennent les autres places ; si la table a moins de
  places qu'eux, les derniers dans cet ordre MUST perdre leur place (spectateurs), et une ligne du chat MUST le dire
  (« Plus de place pour Zoé : la table passe à 4 places. »).
- Un joueur qui perd sa place (il la quitte, un vote l'exclut, un autre jeu, une table réduite, un salon chargé à
  la table de cartes) MUST ne plus être
  compté parmi les **joueurs** du salon (la liste des joueurs le montre spectateur).
- Une table de cartes MUST avoir ses places dès qu'elle est montrée, même quand le salon vient d'être chargé.

#### Scenario: Une place jamais tenue d'abord
- **WHEN** au Tarot à 4, avant la donne, Léa est à la place 1, Malo à la place 2, Zoé à la place 3 ; Malo quitte la
  table, puis Léa ; Ana clique « Prendre une place », puis Hugo
- **THEN** Ana s'assoit à la place 4 (aucun joueur ne l'a tenue), Hugo à la place 2 (libérée avant la place 1)

#### Scenario: Un joueur parti en pleine donne revient
- **WHEN** au Tarot à 4, Léa (place 1) quitte la table pendant une donne, la place 4 étant tenue par un robot depuis le
  début, puis Léa clique « Prendre une place » avant la fin de la donne
- **THEN** elle reprend la place 1 et sa main ; si elle revient seulement après la fin de la donne, elle prend la
  place 4 (jamais tenue)

#### Scenario: L'hôte change de jeu
- **WHEN** au Tarot, Léa est à la place 1 et Malo à la place 2 ; l'hôte choisit la Coinche, puis Malo clique « Prendre
  une place » avant Léa
- **THEN** Léa et Malo sont spectateurs dès le changement (le chat le dit) ; Malo s'assoit à la place 1, Léa à la
  place 2

#### Scenario: Un salon rechargé
- **WHEN** le serveur a redémarré et le salon montre la table du Tarot avant la donne
- **THEN** « Prendre une place » assoit le joueur à la place 1 ; la table n'est pas « complète »

### Requirement: Ordre du jeu autour de la table
- **Le sens du jeu** : le jeu MUST passer d'une place à la **suivante** dans l'ordre de la table (après la dernière, la
  place 1). De quel côté est la place suivante MUST suivre la règle officielle de chaque jeu :
  - **Tarot** (règlement de la FFT) et **Coinche** (règles de la belote contrée, FFB ; pagat) : **vers la droite**, le
    sens inverse des aiguilles d'une montre. La place suivante est à droite : le joueur à droite du donneur parle et
    entame le premier, la donne passe à droite.
  - **Texas Hold'em** (TDA) et **Trou du cul** (le Président : pagat, Wikipédia) : **vers la gauche**, le sens des
    aiguilles d'une montre. La place suivante est à gauche (au Hold'em, la petite blinde à gauche du bouton).

  Une place qui ne joue plus est sautée : sortie au Trou du cul, éliminée, couchée ou à tapis au Hold'em, ou qui a
  passé dans le pli en cours au Trou du cul.
- **Qui commence** :
  - **Trou du cul** : à la première manche (ou après un changement du nombre de places), celui qui a le 3 de trèfle ;
    ensuite le Trou du cul de la manche précédente (le rôle reste à la place, même si un autre joueur l'a prise). Un
    pli ramassé : celui qui l'a ramassé ouvre ; s'il est sorti, la place suivante encore en jeu.
  - **Tarot** : à la première donne (ou après un changement du nombre de places), la place 1 parle la première (le
    donneur est la dernière place, à sa gauche) ; à chaque donne suivante, même quand tous ont passé, le donneur et
    le premier à parler avancent d'une place. Le premier à parler entame le premier pli, sauf un chelem annoncé (le
    preneur entame) ; le gagnant d'un pli entame le suivant.
  - **Coinche** : à la première donne d'une partie, la place 4 donne, la place 1 (à sa droite) parle et entame ; le
    donneur avance d'une place à chaque donne, même après quatre passes. Après une coinche, les deux preneurs
    répondent dans l'ordre du jeu à partir du coincheur. Le gagnant d'un pli entame le suivant.
  - **Texas Hold'em** : le bouton de la première main est tiré au hasard parmi les places ; il avance ensuite à la
    place suivante encore en jeu à chaque main ; les blindes et la parole comme dans « Texas Hold'em » (à deux, le
    bouton est la petite blinde).
- **La table montrée** : les pastilles des autres places MUST être rangées comme autour d'une vraie table vue de ma
  place (moi en bas, les autres en face), pour que le jeu se lise dans son vrai sens :
  - dans un jeu qui tourne **vers la gauche** (Hold'em, Trou du cul), de gauche à droite (puis la rangée suivante) la
    place qui joue **après moi** d'abord, celle qui joue **avant moi** en dernier : le jeu va de moi à la pastille de
    gauche, traverse la rangée et revient à moi ;
  - dans un jeu qui tourne **vers la droite** (Tarot, Coinche), l'inverse : la place qui joue **après moi** est la
    pastille de **droite**, celle qui joue **avant moi** celle de gauche ; le jeu va de moi à la pastille de droite,
    traverse la rangée vers la gauche et revient à moi (à la Coinche : à gauche l'adversaire qui joue avant moi, en
    face mon partenaire, à droite l'adversaire qui joue après moi).

  Un spectateur MUST voir la table comme s'il était assis juste avant la place 1 : de gauche à droite, de la place 1 à
  la dernière dans un jeu qui tourne vers la gauche, de la dernière à la place 1 dans un jeu qui tourne vers la
  droite. Une pastille MUST garder sa position d'une donne à l'autre (seul un changement de place la déplace). Avant
  la première donne, la liste des places (la mienne comprise) se lit dans l'ordre de la table, de la place 1 à la
  dernière.

#### Scenario: Les pastilles depuis ma place, vers la droite
- **WHEN** au Tarot à 4, je suis à la place 3, à la première comme à la troisième donne
- **THEN** je vois, de gauche à droite, les places 2, 1 et 4 : la place 4, qui joue après moi, est à droite ; à la
  troisième donne, la place 3 (moi) parle la première, puis la place 4

#### Scenario: La Coinche depuis la place 1
- **WHEN** je suis à la place 1 de la Coinche
- **THEN** je vois, de gauche à droite, la place 4 (adversaire, qui donne la première donne), la place 3
  (partenaire) et la place 2 (adversaire, qui parle juste après moi)

#### Scenario: Les pastilles depuis ma place, vers la gauche
- **WHEN** au Hold'em à 4, je suis à la place 3
- **THEN** je vois, de gauche à droite, les places 4, 1 et 2 : la place 4, qui joue après moi, est à gauche

#### Scenario: Le premier à parler avance d'une place
- **WHEN** au Tarot à 5, tous passent à la première donne, puis Léa quitte la place 1 et Malo prend une place
- **THEN** à la deuxième donne, la place 2 parle et entame la première, puis la place 3, et ainsi de suite
