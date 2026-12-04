## ADDED Requirements

### Requirement: Prendre une place
Les places d'une table de cartes MUST avoir un **ordre**, celui de la table (place 1, place 2… jusqu'à la dernière),
fixe pendant toute la partie, quelle que soit la personne qui les tient.
- **Quelle place** : un joueur qui prend une place (« Prendre une place », avant la donne comme en cours de donne)
  MUST prendre, parmi les places tenues par un robot (au Hold'em, jamais une place éliminée) :
  1. **la sienne** : la dernière place qu'il a tenue, si aucun autre joueur ne s'y est assis depuis — **chaque fois**
     qu'il revient, pendant la manche qu'il a quittée (il reprend sa main et ses points : « Reprendre ma place ») comme
     après ; on ne quitte pas la table pour changer de main (ni, au Hold'em, de tapis) ;
  2. sinon une place qu'**aucun joueur n'a tenue** depuis que la table est mise, la première dans l'ordre de la
     table ;
  3. sinon (toutes les places libres ont été tenues par un joueur) la place **libérée depuis le plus longtemps**.

  La table MUST retenir, pour chaque place, le dernier joueur qui l'a tenue et le moment où il l'a quittée (qu'il
  parte de lui-même ou par le vote /kick). Cette mémoire MUST repartir de zéro chaque fois que la table est **mise** :
  un changement d'activité (un autre jeu, ou le salon passé par une autre activité puis revenu au même jeu), un salon
  chargé (redémarrage du serveur) ; un autre nombre de places ne l'efface que pour les places retirées. Un joueur MUST
  garder sa place d'une donne à l'autre, jusqu'à ce qu'il la quitte.
- **Un changement d'activité** : quand le salon change d'activité — un autre jeu de cartes (une donne en cours est
  annulée), une autre activité, ou une autre activité puis **le même jeu** (Cartes → Chat → Cartes, même jeu) —, tous
  les joueurs assis MUST perdre leur place et redevenir spectateurs ; la table n'a que des robots et chacun la reprend
  par « Prendre une place », dans l'ordre d'arrivée (le premier prend la place 1, le suivant la place 2…) : un joueur
  parti entre-temps n'est jamais remis à table, et les places peuvent changer d'un jeu à l'autre. Une ligne du chat
  MUST le dire quand quelqu'un était assis (« Changement d'activité : les places de la table sont libres, chacun en
  reprend une (« Prendre une place »). »). Une donne commencée depuis une autre activité (« Distribuer » depuis le chat)
  MUST garder ses places : le salon passe aux Cartes avec elle.
- **Un autre nombre de places** (le même jeu, choisi dans Partie ou avec l'activité ; hors d'une donne, ou à la donne
  suivante) : l'hôte MUST ne pas pouvoir mettre **moins de places que de joueurs assis** — seuls des robots perdent
  leur place, jamais un joueur — : le choix est grisé dans Partie et dans la fenêtre des activités (« 4 joueurs sont
  assis : pas moins de 4 places. »), et le serveur le refuse avec ce message. Les joueurs assis MUST garder **leur**
  place. Les places retirées MUST être d'abord celles des **robots neutres** (aucun joueur ne les a tenues depuis que
  la table est mise ; la dernière de la table d'abord), puis seulement, s'il n'en reste plus, celles des **robots qui
  remplaçaient un joueur parti** (la plus anciennement libérée d'abord) : la mémoire de ce joueur pour cette place est
  perdue. Les places gardées MUST garder leur mémoire ; elles sont renumérotées dans l'ordre de la table (place 1,
  place 2…). Plus de places : des robots neutres MUST s'ajouter après la dernière. Une table d'un autre nombre de
  places MUST recommencer comme une table neuve pour l'ordre du jeu (« Ordre du jeu autour de la table »). Si des
  joueurs se sont assis entre un nombre choisi pendant une donne et la donne suivante, la table MUST garder le plus
  petit nombre de places permis qui les assoit tous (le réglage de l'hôte suit), et une ligne du chat MUST le dire
  (« La table garde 5 places : 5 joueurs y sont assis. »).
- **Une table complète : attendre une place** (tous les jeux sauf le Texas Hold'em) : quand aucun robot ne tient de
  place, « Prendre une place » MUST mettre le joueur **en attente**, dans l'ordre d'arrivée, tant qu'une donne est sur
  la table (distribuée : en cours, ou finie et ses résultats montrés). Il MUST s'asseoir **à la donne suivante** (la
  manche suivante au Trou du cul ; à la Coinche, la donne suivante de la partie), avant qu'elle soit distribuée : sur
  une place tenue par un robot (selon « Quelle place »), sinon la table **s'agrandit** pour lui jusqu'au nombre de
  places le plus grand du jeu — le réglage de l'hôte suit, et une ligne du chat le dit (« La table passe à 5 places :
  1 joueur attendait une place. ») —. Au maximum du jeu, il MUST attendre qu'un joueur quitte la table (il s'assied
  à la donne qui suit ce départ). Une place libérée pendant une donne MUST attendre la donne suivante (le joueur parti
  peut revenir à sa main d'ici là) ; un nouveau venu MUST passer derrière ceux qui attendent, sauf pour reprendre sa
  propre place. Tant qu'aucune donne n'est sur la table (avant la première donne), rien n'est à attendre : la table
  MUST s'agrandir tout de suite (le réglage de l'hôte suit, dit), ou, au maximum du jeu, la première place libérée
  MUST aller au premier qui attend. Le joueur en attente MUST le voir à la place de « Prendre une place » (« Tu attends
  une place : tu t'assiéras à la donne suivante. ») avec **« Ne plus attendre »** ; une ligne du chat MUST le dire à
  tous (« Léa attend une place à la table. »). Il MUST quitter la file s'il ne l'attend plus, s'il est absent du salon
  (sa dernière connexion partie) ou si l'activité change (toutes les places libérées). **Au Texas Hold'em** (une
  partie est un tournoi par élimination), on MUST n'entrer que sur une place encore en jeu qu'un robot tient, avec ses
  jetons ; sinon le bouton MUST dire « Table complète », sans file ni place ajoutée.
- Un joueur qui perd sa place (il la quitte, un vote l'exclut, un changement d'activité, un salon chargé à la table de
  cartes) MUST ne plus être compté parmi les **joueurs** du salon (la liste des joueurs le montre spectateur).
- Une table de cartes MUST avoir ses places dès qu'elle est montrée, même quand le salon vient d'être chargé.

#### Scenario: Une place jamais tenue d'abord
- **WHEN** au Tarot à 4, avant la donne, Léa est à la place 1, Malo à la place 2, Zoé à la place 3 ; Malo quitte la
  table, puis Léa ; Ana clique « Prendre une place », puis Hugo
- **THEN** Ana s'assoit à la place 4 (aucun joueur ne l'a tenue), Hugo à la place 2 (libérée avant la place 1)

#### Scenario: Un joueur parti revient à sa place
- **WHEN** au Tarot à 4, Léa (place 1) quitte la table pendant une donne, la place 4 étant tenue par un robot depuis le
  début, puis Léa clique « Prendre une place » avant la fin de la donne
- **THEN** elle reprend la place 1 et sa main ; si elle revient seulement après la fin de la donne, ou trois donnes
  plus tard, elle reprend aussi la place 1, tant qu'aucun autre joueur ne s'y est assis

#### Scenario: Sa place prise entre-temps
- **WHEN** au Tarot à 4, Léa (place 1) puis Malo (place 2) quittent la table ; Zoé, Ana et Hugo prennent une place
  (places 3 et 4, jamais tenues, puis la place 1, la plus anciennement libérée) ; Hugo quitte la table, puis Léa revient
- **THEN** sa place a été tenue par Hugo depuis : elle suit la règle commune et prend la place 2 (libérée avant la
  place 1)

#### Scenario: Pas moins de places que de joueurs
- **WHEN** au Trou du cul à 5, cinq joueurs sont assis ; l'hôte ouvre « Joueurs » dans Partie
- **THEN** 3 et 4 joueurs sont grisés (« 5 joueurs sont assis : pas moins de 5 places. ») ; avec quatre joueurs
  assis, 4 est permis et le robot de la place 5 s'en va

#### Scenario: Moins de places : les robots neutres d'abord
- **WHEN** au Trou du cul à 6, Léa (place 1), Malo (place 3) et Zoé (place 5) sont assis ; Ana a tenu la place 2 et
  l'a quittée ; les places 4 et 6 n'ont jamais été tenues ; l'hôte choisit 4 places
- **THEN** les places 6 puis 4 (robots neutres) sont retirées : Léa, le robot qui garde la place d'Ana, Malo, Zoé
  (places 1 à 4) ; si Ana revient, elle reprend sa place (la place 2) ; si l'hôte choisit d'abord 3 places, la place
  d'Ana est retirée (plus de robot neutre) : Léa, Malo, Zoé gardent leur place, Ana n'a plus de place à elle

#### Scenario: Attendre la donne suivante
- **WHEN** au Trou du cul à 3, Léa, Malo et Zoé jouent une manche ; Ana clique « Prendre une place »
- **THEN** Ana voit « Tu attends une place : tu t'assiéras à la manche suivante. » et « Ne plus attendre » ; le chat
  dit « Ana attend une place à la table. » ; quand l'hôte distribue la manche suivante, la table passe à 4 places
  (dit dans le chat) et Ana joue à la place 4

#### Scenario: Au maximum du jeu
- **WHEN** au Tarot à 5, cinq joueurs jouent une donne ; Ana puis Hugo cliquent « Prendre une place » ; Léa quitte la
  table pendant la donne
- **THEN** Ana et Hugo attendent ; la donne finie, à la donne suivante Ana s'assied à la place de Léa, Hugo attend
  toujours

#### Scenario: Le Texas Hold'em
- **WHEN** au Hold'em, toutes les places encore en jeu sont tenues par des joueurs ; Ana clique « Prendre une place »
- **THEN** le bouton dit « Table complète » ; Ana n'est pas mise en attente

#### Scenario: L'hôte change de jeu
- **WHEN** au Tarot, Léa est à la place 1 et Malo à la place 2 ; l'hôte choisit la Coinche, puis Malo clique « Prendre
  une place » avant Léa
- **THEN** Léa et Malo sont spectateurs dès le changement (le chat le dit) ; Malo s'assoit à la place 1, Léa à la
  place 2

#### Scenario: Le même jeu après le Chat
- **WHEN** au Tarot, Léa est à la place 1 et Malo à la place 2 ; l'hôte passe au Chat, puis de nouveau au Tarot
- **THEN** toutes les places sont libres, Léa et Malo sont spectateurs ; Malo clique « Prendre une place » le premier :
  il prend la place 1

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
