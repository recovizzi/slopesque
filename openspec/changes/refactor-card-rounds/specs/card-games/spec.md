## ADDED Requirements

### Requirement: Déroulé commun d'une manche de cartes
Le déroulé d'une manche MUST être le même dans tous les jeux de cartes (Trou du cul, Tarot, Texas Hold'em, Coinche, et
tout jeu à venir) ; chaque jeu n'y apporte que ses règles, ses lignes du chat et ses pauses.
- **Distribuer** : l'hôte distribue une nouvelle manche du jeu choisi. La table MUST être préparée (un autre jeu libère
  toutes les places ; le nombre de places de l'hôte ; les joueurs en attente s'assoient, voir « Prendre une place »),
  l'apparence des cartes relue, et les points de chaque place MUST aller à celui qui y est assis. Le salon MUST passer
  à l'activité Cartes s'il était dans une autre, quel que soit le jeu, puis le chat annonce la manche. Pendant une
  manche, « Distribuer » MUST être refusé (Trou du cul : « Une manche est en cours. » ; Tarot : « Une donne est en
  cours. » ; Hold'em, Coinche : « Une partie est en cours. »), sauf une partie de plusieurs donnes arrêtée entre deux
  donnes (la table arrêtée après ses échecs) : elle MUST reprendre à la donne suivante.
- **Un coup d'un joueur** MUST être vérifié de la même façon dans chaque jeu : « Tu n'es pas à la table. » s'il n'y
  est pas assis ou qu'aucune manche n'est sur la table ; « Ce n'est pas ton tour. » quand la main n'est pas à sa place
  (au Tarot aussi : enchère, appel, écart, carte) ; puis la règle du jeu, avec son message. Passer un pli
  (`cards:pass`) MUST n'être accepté que par un jeu où l'on passe un pli (le Trou du cul) : ailleurs, il MUST être
  refusé avec un message (au Tarot : « Au Tarot, on ne passe pas : joue une carte. » ; à la Coinche : « À la Coinche,
  on ne passe pas un pli : joue une carte. » ; au Hold'em : « Au Hold'em, utilise les boutons de mise. »).
- **L'horloge du tour** (« Exclure ? » après 30 s, voir « Faire quitter la table un joueur qui la fait attendre ») MUST
  repartir après chaque coup joué, même quand la même place rejoue aussitôt (le Trou du cul après un 2 ; la Coinche
  quand le dernier joueur d'un pli le remporte ; le preneur du Tarot qui appelle ou écarte après avoir pris).
- **Le compte** : chaque donne finie MUST être comptée une fois — la manche entière au Trou du cul et au Tarot, la
  partie entière au Hold'em, chaque donne à la Coinche —, y compris une donne où tout le monde a passé (Tarot, Coinche),
  comptée sans points. Le compte MUST donner les points de chaque place à son dernier joueur et son entrée au Palmarès,
  puis le chat le dit ; ensuite, la place de chaque joueur parti pendant la donne MUST prendre un nom de robot, et une
  ligne du chat MUST le dire, dans tous les jeux (« Léa a quitté la table : un robot prend sa place. »). À la Coinche,
  chaque donne suivante MUST donner les points de chaque place à celui qui y est assis à ce moment.
- **Les robots** : quand la règle refuse le coup qu'un robot a choisi (ce qui ne devrait pas arriver), il MUST jouer
  le **premier coup permis** : passer (aux enchères du Tarot et de la Coinche ; au Trou du cul, sauf à l'entame : sa
  plus petite carte), parler sans miser au Hold'em (sinon se coucher), le premier Roi qu'il peut appeler, les
  premières cartes qu'il peut écarter, la première carte permise. Un robot MUST ne jamais bloquer la table ; le journal
  du serveur le dit. Le rythme des robots (leurs pauses) MUST rester celui de chaque jeu.

#### Scenario: Un joueur parti pendant une donne de Tarot
- **WHEN** Léa quitte la table pendant une donne de Tarot, puis les robots la finissent
- **THEN** au compte, les points de sa place sont les siens ; puis sa place prend un nom de robot et le chat dit
  « Léa a quitté la table : un robot prend sa place. »

#### Scenario: Tout le monde passe à la Coinche
- **WHEN** Léa quitte la table pendant les enchères d'une donne de Coinche, et les quatre places passent
- **THEN** la donne est comptée sans points ; la place de Léa prend un nom de robot, dit dans le chat ; la donne
  suivante vient ensuite

#### Scenario: Pas mon tour au Tarot
- **WHEN** au Tarot, pendant les enchères, j'annonce alors que c'est au tour d'une autre place
- **THEN** « Ce n'est pas ton tour. »

#### Scenario: Le coup refusé d'un robot
- **WHEN** la règle refuse le coup qu'un robot du Tarot a choisi pendant les enchères
- **THEN** il passe (le premier coup permis), et la donne continue
